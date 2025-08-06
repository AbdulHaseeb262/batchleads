import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import User from '@/models/User';
import { verifyToken } from '@/lib/jwt';
import { scraperService } from '@/lib/scraperService';

export async function POST(request) {
  try {
    await dbConnect();
    
    const authorization = request.headers.get('authorization');
    
    if (!authorization || !authorization.startsWith('Bearer ')) {
      return NextResponse.json({
        success: false,
        message: 'Not authorized to access this route'
      }, { status: 401 });
    }

    const token = authorization.split(' ')[1];
    const { accessToken, propertyIds } = await request.json();

    if (!accessToken) {
      return NextResponse.json({
        success: false,
        message: 'Access token is required. Please make sure you are logged into BatchLeads.'
      }, { status: 400 });
    }

    // Basic JWT format validation
    if (!accessToken.includes('.') || accessToken.split('.').length !== 3) {
      return NextResponse.json({
        success: false,
        message: 'Invalid access token format.'
      }, { status: 400 });
    }

    try {
      const decoded = verifyToken(token);
      const user = await User.findById(decoded.id);
      
      if (!user) {
        return NextResponse.json({
          success: false,
          message: 'User not found'
        }, { status: 401 });
      }

      if (user.role !== 'admin' && user.status !== 'approved') {
        return NextResponse.json({
          success: false,
          message: 'Account not yet approved by admin'
        }, { status: 403 });
      }

      // Start the actual Python scraper with property IDs from extension
      const result = await scraperService.startScrape(user._id.toString(), accessToken, propertyIds);
      
      // Update user's scrape statistics
      user.scrapeCount += 1;
      user.lastScrapeAt = new Date();
      await user.save();

      return NextResponse.json({
        success: true,
        message: 'Scraping started successfully',
        data: {
          scrapeId: result.scrapeId,
          status: result.status,
          startTime: new Date().toISOString()
        }
      });

    } catch (error) {
      return NextResponse.json({
        success: false,
        message: 'Invalid token'
      }, { status: 401 });
    }

  } catch (error) {
    console.error('Start scrape error:', error);
    return NextResponse.json({
      success: false,
      message: 'Server error starting scrape'
    }, { status: 500 });
  }
}
