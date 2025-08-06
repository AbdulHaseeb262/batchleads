import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import Scrape from '@/models/Scrape';
import User from '@/models/User';

export async function POST(request) {
  try {
    await dbConnect();

    const body = await request.json();
    const { scrapeId, status, propertiesProcessed, error, completedAt } = body;

    if (!scrapeId || !status) {
      return NextResponse.json({ success: false, message: 'Missing scrapeId or status' }, { status: 400 });
    }

    // Optional: Add worker token authentication
    // const workerToken = request.headers.get('authorization')?.replace('Bearer ', '');
    // if (process.env.WORKER_TOKEN && workerToken !== process.env.WORKER_TOKEN) {
    //   return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    // }

    const scrape = await Scrape.findById(scrapeId);
    if (!scrape) {
      return NextResponse.json({ success: false, message: 'Scrape not found' }, { status: 404 });
    }

    // Update scrape status
    scrape.status = status;
    
    if (propertiesProcessed !== undefined) {
      scrape.propertiesProcessed = propertiesProcessed;
    }
    
    if (error) {
      scrape.error = error;
    }
    
    if (completedAt) {
      scrape.completedAt = new Date(completedAt);
    }

    // Clear access token for security (no longer needed)
    if (status === 'completed' || status === 'failed') {
      scrape.accessToken = undefined;
    }

    await scrape.save();

    // Update user statistics if completed successfully
    if (status === 'completed' && propertiesProcessed > 0) {
      await User.findByIdAndUpdate(scrape.userId, {
        $inc: { scrapeCount: 1 },
        lastScrapeAt: new Date()
      });
    }

    return NextResponse.json({
      success: true,
      message: 'Scrape status updated successfully'
    });

  } catch (error) {
    console.error('Error updating scrape status:', error);
    return NextResponse.json({ success: false, message: 'Internal server error' }, { status: 500 });
  }
}
