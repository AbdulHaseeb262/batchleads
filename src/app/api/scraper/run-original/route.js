import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import dbConnect from '@/lib/dbConnect';
import User from '@/models/User';
import Scrape from '@/models/Scrape';
import { spawn } from 'child_process';
import path from 'path';

export async function POST(request) {
  try {
    await dbConnect();

    // Get token from Authorization header
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ success: false, message: 'No token provided' }, { status: 401 });
    }

    const token = authHeader.substring(7);
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);

    if (!user || user.status !== 'approved') {
      return NextResponse.json({ success: false, message: 'Access denied' }, { status: 403 });
    }

    // Get request body with access token
    const body = await request.json();
    const { accessToken } = body;

    if (!accessToken) {
      return NextResponse.json({ success: false, message: 'BatchLeads access token is required' }, { status: 400 });
    }

    // Create new scrape record
    const scrape = new Scrape({
      userId: user._id,
      status: 'started',
      propertyIds: [],
      propertiesProcessed: 0,
      totalProperties: 0,
      createdAt: new Date()
    });

    await scrape.save();

    // Check if running on Vercel
    const isVercel = process.env.VERCEL === '1';
    
    if (isVercel) {
      // On Vercel: Store scrape request for local worker to pick up
      scrape.status = 'queued';
      scrape.accessToken = accessToken; // Store temporarily for worker pickup
      await scrape.save();
      
      return NextResponse.json({ 
        success: true, 
        data: { scrapeId: scrape._id.toString() },
        message: 'Scrape queued for processing. Your local worker will pick it up.' 
      });
    } else {
      // Local: Start the original Python script with access token
      runOriginalScriptWithToken(scrape._id.toString(), user._id.toString(), accessToken);
      
      return NextResponse.json({ 
        success: true, 
        data: { scrapeId: scrape._id.toString() },
        message: 'Original scraping script started successfully with your access token' 
      });
    }

  } catch (error) {
    console.error('Start original script error:', error);
    if (error.name === 'JsonWebTokenError') {
      return NextResponse.json({ success: false, message: 'Invalid token' }, { status: 401 });
    }
    return NextResponse.json({ success: false, message: 'Internal server error' }, { status: 500 });
  }
}

async function runOriginalScript(scrapeId, userId) {
  try {
    console.log(`Starting original script for scrape ${scrapeId}`);
    
    // Path to the original Python script
    const scriptPath = path.join(process.cwd(), '..', 'original_script_with_download.py');
    
    // Spawn Python process
    const pythonProcess = spawn('py', [scriptPath], {
      cwd: path.join(process.cwd(), '..'),
      stdio: ['pipe', 'pipe', 'pipe']
    });

    let output = '';
    let errorOutput = '';

    pythonProcess.stdout.on('data', (data) => {
      const message = data.toString();
      console.log(`Python stdout: ${message}`);
      output += message;
    });

    pythonProcess.stderr.on('data', (data) => {
      const message = data.toString();
      console.error(`Python stderr: ${message}`);
      errorOutput += message;
    });

    pythonProcess.on('close', async (code) => {
      await dbConnect();
      
      try {
        const scrape = await Scrape.findById(scrapeId);
        if (!scrape) return;

        if (code === 0) {
          // Success - try to count properties from output or CSV file
          let propertiesProcessed = 0;
          
          // Try to extract property count from output
          const processedMatch = output.match(/Processed (\d+) properties/i);
          if (processedMatch) {
            propertiesProcessed = parseInt(processedMatch[1]);
          }

          scrape.status = 'completed';
          scrape.propertiesProcessed = propertiesProcessed;
          scrape.completedAt = new Date();
          
          console.log(`Original script completed successfully for scrape ${scrapeId}. Properties processed: ${propertiesProcessed}`);
        } else {
          scrape.status = 'failed';
          scrape.error = errorOutput || `Process exited with code ${code}`;
          console.error(`Original script failed for scrape ${scrapeId}. Exit code: ${code}`);
        }

        await scrape.save();

        // Update user's scrape count and last scrape time
        if (code === 0) {
          await User.findByIdAndUpdate(userId, {
            $inc: { scrapeCount: 1 },
            lastScrapeAt: new Date()
          });
        }

      } catch (dbError) {
        console.error('Error updating scrape status:', dbError);
      }
    });

    pythonProcess.on('error', async (error) => {
      console.error(`Failed to start Python process: ${error}`);
      
      await dbConnect();
      try {
        const scrape = await Scrape.findById(scrapeId);
        if (scrape) {
          scrape.status = 'failed';
          scrape.error = `Failed to start process: ${error.message}`;
          await scrape.save();
        }
      } catch (dbError) {
        console.error('Error updating scrape status after process error:', dbError);
      }
    });

  } catch (error) {
    console.error('Error in runOriginalScript:', error);
    
    await dbConnect();
    try {
      const scrape = await Scrape.findById(scrapeId);
      if (scrape) {
        scrape.status = 'failed';
        scrape.error = error.message;
        await scrape.save();
      }
    } catch (dbError) {
      console.error('Error updating scrape status:', dbError);
    }
  }
}

async function runApiOnlyScript(scrapeId, userId, accessToken, propertyIds) {
  try {
    console.log(`Starting API-only script for scrape ${scrapeId} with ${propertyIds.length} properties`);
    
    // Path to the API-only Python script
    const scriptPath = path.join(process.cwd(), '..', 'api_only_scraper.py');
    
    // Spawn Python process with access token and property IDs as arguments
    const pythonProcess = spawn('py', [scriptPath, accessToken, JSON.stringify(propertyIds)], {
      cwd: path.join(process.cwd(), '..'),
      stdio: ['pipe', 'pipe', 'pipe']
    });

    let output = '';
    let errorOutput = '';

    pythonProcess.stdout.on('data', (data) => {
      const message = data.toString();
      console.log(`Python stdout: ${message}`);
      output += message;
    });

    pythonProcess.stderr.on('data', (data) => {
      const message = data.toString();
      console.error(`Python stderr: ${message}`);
      errorOutput += message;
    });

    pythonProcess.on('close', async (code) => {
      await dbConnect();
      
      try {
        const scrape = await Scrape.findById(scrapeId);
        if (!scrape) return;

        if (code === 0) {
          // Success - try to count properties from output or CSV file
          let propertiesProcessed = 0;
          
          // Try to extract property count from output
          const processedMatch = output.match(/Processed (\d+) properties/i);
          if (processedMatch) {
            propertiesProcessed = parseInt(processedMatch[1]);
          } else {
            // Fallback to total properties if no specific count found
            propertiesProcessed = propertyIds.length;
          }

          scrape.status = 'completed';
          scrape.propertiesProcessed = propertiesProcessed;
          scrape.completedAt = new Date();
          
          console.log(`API-only script completed successfully for scrape ${scrapeId}. Properties processed: ${propertiesProcessed}`);
        } else {
          scrape.status = 'failed';
          scrape.error = errorOutput || `Process exited with code ${code}`;
          console.error(`API-only script failed for scrape ${scrapeId}. Exit code: ${code}`);
        }

        await scrape.save();

        // Update user's scrape count and last scrape time
        if (code === 0) {
          await User.findByIdAndUpdate(userId, {
            $inc: { scrapeCount: 1 },
            lastScrapeAt: new Date()
          });
        }

      } catch (dbError) {
        console.error('Error updating scrape status:', dbError);
      }
    });

    pythonProcess.on('error', async (error) => {
      console.error(`Failed to start Python process: ${error}`);
      
      await dbConnect();
      try {
        const scrape = await Scrape.findById(scrapeId);
        if (scrape) {
          scrape.status = 'failed';
          scrape.error = `Failed to start process: ${error.message}`;
          await scrape.save();
        }
      } catch (dbError) {
        console.error('Error updating scrape status after process error:', dbError);
      }
    });

  } catch (error) {
    console.error('Error in runApiOnlyScript:', error);
    
    await dbConnect();
    try {
      const scrape = await Scrape.findById(scrapeId);
      if (scrape) {
        scrape.status = 'failed';
        scrape.error = error.message;
        await scrape.save();
      }
    } catch (dbError) {
      console.error('Error updating scrape status:', dbError);
    }
  }
}

async function runOriginalScriptWithToken(scrapeId, userId, accessToken) {
  try {
    console.log(`Starting original script with access token for scrape ${scrapeId}`);
    
    // Path to the original Python script
    const scriptPath = path.join(process.cwd(), '..', 'original_script_with_download.py');
    
    // Spawn Python process with access token as argument
    const pythonProcess = spawn('py', [scriptPath, accessToken], {
      cwd: path.join(process.cwd(), '..'),
      stdio: ['pipe', 'pipe', 'pipe']
    });

    let output = '';
    let errorOutput = '';

    pythonProcess.stdout.on('data', (data) => {
      const message = data.toString();
      console.log(`Python stdout: ${message}`);
      output += message;
    });

    pythonProcess.stderr.on('data', (data) => {
      const message = data.toString();
      console.error(`Python stderr: ${message}`);
      errorOutput += message;
    });

    pythonProcess.on('close', async (code) => {
      await dbConnect();
      
      try {
        const scrape = await Scrape.findById(scrapeId);
        if (!scrape) return;

        if (code === 0) {
          // Success - try to count properties from output or CSV file
          let propertiesProcessed = 0;
          
          // Try to extract property count from output
          const processedMatch = output.match(/Processed (\d+) properties/i);
          if (processedMatch) {
            propertiesProcessed = parseInt(processedMatch[1]);
          }

          scrape.status = 'completed';
          scrape.propertiesProcessed = propertiesProcessed;
          scrape.completedAt = new Date();
          
          console.log(`Original script with token completed successfully for scrape ${scrapeId}. Properties processed: ${propertiesProcessed}`);
        } else {
          scrape.status = 'failed';
          scrape.error = errorOutput || `Process exited with code ${code}`;
          console.error(`Original script with token failed for scrape ${scrapeId}. Exit code: ${code}`);
        }

        await scrape.save();

        // Update user's scrape count and last scrape time
        if (code === 0) {
          await User.findByIdAndUpdate(userId, {
            $inc: { scrapeCount: 1 },
            lastScrapeAt: new Date()
          });
        }

      } catch (dbError) {
        console.error('Error updating scrape status:', dbError);
      }
    });

    pythonProcess.on('error', async (error) => {
      console.error(`Failed to start Python process: ${error}`);
      
      await dbConnect();
      try {
        const scrape = await Scrape.findById(scrapeId);
        if (scrape) {
          scrape.status = 'failed';
          scrape.error = `Failed to start process: ${error.message}`;
          await scrape.save();
        }
      } catch (dbError) {
        console.error('Error updating scrape status after process error:', dbError);
      }
    });

  } catch (error) {
    console.error('Error in runOriginalScriptWithToken:', error);
    
    await dbConnect();
    try {
      const scrape = await Scrape.findById(scrapeId);
      if (scrape) {
        scrape.status = 'failed';
        scrape.error = error.message;
        await scrape.save();
      }
    } catch (dbError) {
      console.error('Error updating scrape status:', dbError);
    }
  }
}
