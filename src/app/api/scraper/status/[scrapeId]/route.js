import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import User from '@/models/User';
import { verifyToken } from '@/lib/jwt';
import { scraperService } from '@/lib/scraperService';

export async function GET(request, { params }) {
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
    const { scrapeId } = params;

    if (!scrapeId) {
      return NextResponse.json({
        success: false,
        message: 'Scrape ID is required'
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

      // Get scrape status from the scraper service
      const scrapeStatus = scraperService.getScrapeStatus(scrapeId);

      if (scrapeStatus.status === 'not_found') {
        return NextResponse.json({
          success: false,
          message: 'Scrape not found'
        }, { status: 404 });
      }

      return NextResponse.json({
        success: true,
        data: {
          scrape: scrapeStatus
        }
      });

    } catch (error) {
      return NextResponse.json({
        success: false,
        message: 'Invalid token'
      }, { status: 401 });
    }

  } catch (error) {
    console.error('Get scrape status error:', error);
    return NextResponse.json({
      success: false,
      message: 'Server error getting scrape status'
    }, { status: 500 });
  }
}
