import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

export class ScraperService {
  constructor() {
    this.activeProcesses = new Map();
  }

  async startScrape(userId, accessToken, propertyIds = null) {
    try {
      // Create a unique scrape ID
      const scrapeId = `${userId}_${Date.now()}`;
      
      // Use the new API-only Python script
      const scriptPath = path.join(process.cwd(), '../properties_leads_phone_only.py');
      
      // Create exports directory if it doesn't exist
      const exportsDir = path.join(process.cwd(), '../exports');
      if (!fs.existsSync(exportsDir)) {
        fs.mkdirSync(exportsDir, { recursive: true });
      }
      
      // Output CSV path
      const csvPath = path.join(exportsDir, `scrape_${scrapeId}.csv`);
      
      // Prepare arguments for the Python script
      const args = [scriptPath, accessToken, csvPath];
      
      // If property IDs are provided, add them as a JSON argument
      if (propertyIds && Array.isArray(propertyIds) && propertyIds.length > 0) {
        args.push('--property_ids', JSON.stringify(propertyIds));
        console.log(`[${scrapeId}] Starting scrape with ${propertyIds.length} property IDs from extension`);
      } else {
        console.log(`[${scrapeId}] Starting scrape with sample data (no property IDs provided)`);
      }
      
      // Start the Python process
      const pythonProcess = spawn('py', args, {
        cwd: path.join(process.cwd(), '..'),
        stdio: ['pipe', 'pipe', 'pipe']
      });
      
      // Store the process info
      const processInfo = {
        process: pythonProcess,
        csvPath,
        startTime: new Date(),
        status: 'running',
        output: '',
        error: '',
        propertiesProcessed: 0
      };
      
      this.activeProcesses.set(scrapeId, processInfo);
      
      // Handle process output
      pythonProcess.stdout.on('data', (data) => {
        const dataStr = data.toString();
        processInfo.output += dataStr;
        console.log(`[${scrapeId}] Python output:`, dataStr);
        
        // Count processed properties (assuming each row printed represents a property)
        const rows = dataStr.split('\n').filter(line => 
          line.trim().startsWith('[') && line.includes(',')
        );
        processInfo.propertiesProcessed += rows.length;
      });
      
      pythonProcess.stderr.on('data', (data) => {
        const errorStr = data.toString();
        processInfo.error += errorStr;
        console.error(`[${scrapeId}] Python error:`, errorStr);
      });
      
      pythonProcess.on('close', async (code) => {
        try {
          processInfo.endTime = new Date();
          processInfo.duration = processInfo.endTime - processInfo.startTime;
          
          if (code === 0) {
            processInfo.status = 'completed';
            console.log(`[${scrapeId}] Scrape completed successfully`);
          } else {
            processInfo.status = 'failed';
            processInfo.error += `\nProcess exited with code ${code}`;
            console.error(`[${scrapeId}] Scrape failed with code ${code}`);
          }
          
        } catch (error) {
          console.error(`[${scrapeId}] Error in process cleanup:`, error);
          processInfo.status = 'failed';
          processInfo.error += `\nCleanup error: ${error.message}`;
        }
      });
      
      pythonProcess.on('error', async (error) => {
        try {
          processInfo.status = 'failed';
          processInfo.error += `\nProcess error: ${error.message}`;
          processInfo.endTime = new Date();
          
          console.error(`[${scrapeId}] Process error:`, error);
        } catch (cleanupError) {
          console.error(`[${scrapeId}] Error in error cleanup:`, cleanupError);
        }
      });
      
      return {
        scrapeId,
        status: 'started',
        message: 'Scraping process started successfully'
      };
      
    } catch (error) {
      console.error('Error starting scrape:', error);
      throw new Error(`Failed to start scrape: ${error.message}`);
    }
  }
  
  getScrapeStatus(scrapeId) {
    const processInfo = this.activeProcesses.get(scrapeId);
    
    if (!processInfo) {
      return {
        status: 'not_found',
        message: 'Scrape process not found'
      };
    }
    
    return {
      scrapeId,
      status: processInfo.status,
      startTime: processInfo.startTime,
      endTime: processInfo.endTime,
      duration: processInfo.duration,
      propertiesProcessed: processInfo.propertiesProcessed,
      output: processInfo.output.slice(-1000), // Last 1000 characters
      error: processInfo.error ? processInfo.error.slice(-500) : null, // Last 500 characters of errors
      csvPath: processInfo.status === 'completed' ? processInfo.csvPath : null
    };
  }
  
  getAllActiveProcesses() {
    const processes = [];
    for (const [scrapeId, processInfo] of this.activeProcesses.entries()) {
      processes.push({
        scrapeId,
        status: processInfo.status,
        startTime: processInfo.startTime,
        propertiesProcessed: processInfo.propertiesProcessed
      });
    }
    return processes;
  }
  
  stopScrape(scrapeId) {
    const processInfo = this.activeProcesses.get(scrapeId);
    
    if (!processInfo) {
      return {
        success: false,
        message: 'Scrape process not found'
      };
    }
    
    if (processInfo.process && !processInfo.process.killed) {
      processInfo.process.kill();
      processInfo.status = 'stopped';
      processInfo.endTime = new Date();
    }
    
    return {
      success: true,
      message: 'Scrape process stopped'
    };
  }
  
  // Clean up completed processes older than 1 hour
  cleanup() {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    
    for (const [scrapeId, processInfo] of this.activeProcesses.entries()) {
      if (processInfo.endTime && processInfo.endTime < oneHourAgo) {
        this.activeProcesses.delete(scrapeId);
        console.log(`Cleaned up old scrape process: ${scrapeId}`);
      }
    }
  }
}

// Create a singleton instance
export const scraperService = new ScraperService();

// Cleanup old processes every hour
setInterval(() => {
  scraperService.cleanup();
}, 60 * 60 * 1000);
