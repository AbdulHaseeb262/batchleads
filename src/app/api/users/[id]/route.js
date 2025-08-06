import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import User from '@/models/User';

export async function PUT(request, { params }) {
  try {
    await dbConnect();
    
    const { id } = params;
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');

    if (!id) {
      return NextResponse.json({
        success: false,
        message: 'User ID is required'
      }, { status: 400 });
    }

    const user = await User.findById(id);
    if (!user) {
      return NextResponse.json({
        success: false,
        message: 'User not found'
      }, { status: 404 });
    }

    switch (action) {
      case 'approve':
        if (user.status === 'approved') {
          return NextResponse.json({
            success: false,
            message: 'User is already approved'
          }, { status: 400 });
        }

        user.status = 'approved';
        user.approvedAt = new Date();
        await user.save();

        return NextResponse.json({
          success: true,
          message: 'User approved successfully',
          data: { user }
        });

      case 'reject':
        user.status = 'rejected';
        await user.save();

        return NextResponse.json({
          success: true,
          message: 'User rejected successfully',
          data: { user }
        });

      default:
        return NextResponse.json({
          success: false,
          message: 'Invalid action'
        }, { status: 400 });
    }

  } catch (error) {
    console.error('User action error:', error);
    return NextResponse.json({
      success: false,
      message: 'Server error performing action'
    }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    await dbConnect();
    
    const { id } = params;

    if (!id) {
      return NextResponse.json({
        success: false,
        message: 'User ID is required'
      }, { status: 400 });
    }

    const user = await User.findById(id);
    if (!user) {
      return NextResponse.json({
        success: false,
        message: 'User not found'
      }, { status: 404 });
    }

    // Don't allow deleting other admins
    if (user.role === 'admin') {
      return NextResponse.json({
        success: false,
        message: 'Cannot delete admin users'
      }, { status: 403 });
    }

    await User.findByIdAndDelete(id);

    return NextResponse.json({
      success: true,
      message: 'User deleted successfully'
    });

  } catch (error) {
    console.error('Delete user error:', error);
    return NextResponse.json({
      success: false,
      message: 'Server error deleting user'
    }, { status: 500 });
  }
}
