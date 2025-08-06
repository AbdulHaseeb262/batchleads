import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import User from '@/models/User';
import { generateToken } from '@/lib/jwt';

export async function POST(request) {
  try {
    await dbConnect();
    
    const { login, password } = await request.json();

    if (!login || !password) {
      return NextResponse.json({
        success: false,
        message: 'Username/email and password are required'
      }, { status: 400 });
    }

    // Find user by email or username
    const user = await User.findOne({
      $or: [
        { email: login.toLowerCase() },
        { username: login }
      ]
    });

    if (!user) {
      return NextResponse.json({
        success: false,
        message: 'Invalid credentials'
      }, { status: 401 });
    }

    // Check password
    const isPasswordMatch = await user.comparePassword(password);

    if (!isPasswordMatch) {
      return NextResponse.json({
        success: false,
        message: 'Invalid credentials'
      }, { status: 401 });
    }

    // Check if user is approved (skip for admin)
    if (user.role !== 'admin') {
      if (user.status === 'pending') {
        return NextResponse.json({
          success: false,
          message: 'Your account is pending admin approval'
        }, { status: 403 });
      }

      if (user.status === 'rejected') {
        return NextResponse.json({
          success: false,
          message: 'Your account has been rejected'
        }, { status: 403 });
      }
    }

    // Generate token
    const token = generateToken(user._id);

    return NextResponse.json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        user: {
          id: user._id,
          username: user.username,
          email: user.email,
          role: user.role,
          status: user.status,
          scrapeCount: user.scrapeCount,
          lastScrapeAt: user.lastScrapeAt
        }
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({
      success: false,
      message: 'Server error during login'
    }, { status: 500 });
  }
}
