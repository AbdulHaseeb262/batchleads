import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import User from '@/models/User';
import { verifyToken } from '@/lib/jwt';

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
      const user = await User.findById(decoded.id).select('-password');
      
      if (!user) {
        return NextResponse.json({
          success: false,
          message: 'User not found'
        }, { status: 401 });
      }

      // Check if user is approved (skip for admin)
      if (user.role !== 'admin' && user.status !== 'approved') {
        return NextResponse.json({
          success: false,
          message: 'Account not yet approved by admin'
        }, { status: 403 });
      }

      return NextResponse.json({
        success: true,
        data: {
          user: {
            id: user._id,
            username: user.username,
            email: user.email,
            role: user.role,
            status: user.status,
            scrapeCount: user.scrapeCount,
            lastScrapeAt: user.lastScrapeAt,
            createdAt: user.createdAt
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
    console.error('Get user error:', error);
    return NextResponse.json({
      success: false,
      message: 'Server error getting user data'
    }, { status: 500 });
  }
}
