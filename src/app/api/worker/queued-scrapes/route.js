import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import Scrape from '@/models/Scrape';

export async function GET(request) {
  try {
    await dbConnect();

    // Optional: Add worker token authentication
    // const workerToken = request.headers.get('authorization')?.replace('Bearer ', '');
    // if (process.env.WORKER_TOKEN && workerToken !== process.env.WORKER_TOKEN) {
    //   return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    // }

    // Find all queued scrapes
    const queuedScrapes = await Scrape.find({ 
      status: 'queued',
      accessToken: { $exists: true } // Only scrapes with access tokens
    }).select('+accessToken').limit(5); // Process max 5 at a time

    return NextResponse.json({
      success: true,
      scrapes: queuedScrapes
    });

  } catch (error) {
    console.error('Error fetching queued scrapes:', error);
    return NextResponse.json({ success: false, message: 'Internal server error' }, { status: 500 });
  }
}
