import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import User from '@/models/User';
import { verifyToken } from '@/lib/jwt';
import { scraperService } from '@/lib/scraperService';

export async function GET(request) {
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

      // Get active scrape processes
      const activeProcesses = scraperService.getAllActiveProcesses();
      
      return NextResponse.json({
        success: true,
        data: {
          scrapes: activeProcesses,
          pagination: {
            current: 1,
            pages: 1,
            total: activeProcesses.length
          }
        }
      });

    } catch (error) {
      return NextResponse.json({
        success: false,
        message: 'Invalid token'
      }, { status: 401 });
    }

  } catch (error) {
    console.error('Get scrape history error:', error);
    return NextResponse.json({
      success: false,
      message: 'Server error getting scrape history'
    }, { status: 500 });
  }
}
