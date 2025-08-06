import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import User from '@/models/User';

export async function POST(request) {
  try {
    await dbConnect();
    
    const { username, email, password } = await request.json();

    // Validation
    if (!username || !email || !password) {
      return NextResponse.json({
        success: false,
        message: 'All fields are required'
      }, { status: 400 });
    }

    if (password.length < 6) {
      return NextResponse.json({
        success: false,
        message: 'Password must be at least 6 characters'
      }, { status: 400 });
    }

    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [{ email }, { username }]
    });

    if (existingUser) {
      return NextResponse.json({
        success: false,
        message: 'User with this email or username already exists'
      }, { status: 400 });
    }

    // Create user
    const user = await User.create({
      username,
      email,
      password
    });

    return NextResponse.json({
      success: true,
      message: 'User registered successfully. Please wait for admin approval.',
      data: {
        user: {
          id: user._id,
          username: user.username,
          email: user.email,
          status: user.status,
          role: user.role,
          createdAt: user.createdAt
        }
      }
    }, { status: 201 });

  } catch (error) {
    console.error('Registration error:', error);
    return NextResponse.json({
      success: false,
      message: 'Server error during registration'
    }, { status: 500 });
  }
}
