import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import User from '@/models/User';
import Scrape from '@/models/Scrape';
import jwt from 'jsonwebtoken';
import fs from 'fs';
import path from 'path';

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
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id);
      
      if (!user) {
        return NextResponse.json({
          success: false,
          message: 'User not found'
        }, { status: 401 });
      }

      if (user.status !== 'approved') {
        return NextResponse.json({
          success: false,
          message: 'Account not yet approved by admin'
        }, { status: 403 });
      }

      // Find the scrape record
      const scrape = await Scrape.findById(scrapeId);
      
      if (!scrape) {
        return NextResponse.json({
          success: false,
          message: 'Scrape not found'
        }, { status: 404 });
      }

      // Verify the scrape belongs to the user
      if (scrape.userId.toString() !== user._id.toString()) {
        return NextResponse.json({
          success: false,
          message: 'Access denied to this scrape'
        }, { status: 403 });
      }

      if (scrape.status !== 'completed') {
        return NextResponse.json({
          success: false,
          message: `Scrape is not completed yet. Current status: ${scrape.status}`
        }, { status: 400 });
      }

      // Look for the Data.csv file in the project root
      const csvPath = path.join(process.cwd(), '..', 'Data.csv');
      
      // Check if the CSV file exists
      if (!fs.existsSync(csvPath)) {
        return NextResponse.json({
          success: false,
          message: 'CSV file not found on server'
        }, { status: 404 });
      }

      // Read the CSV file
      const csvContent = fs.readFileSync(csvPath, 'utf8');
      const fileName = `scrape_${scrapeId}_${Date.now()}.csv`;

      // Return the CSV file as a download
      return new NextResponse(csvContent, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': `attachment; filename="${fileName}"`,
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0'
        }
      });

    } catch (error) {
      return NextResponse.json({
        success: false,
        message: 'Invalid token'
      }, { status: 401 });
    }

  } catch (error) {
    console.error('Download CSV error:', error);
    return NextResponse.json({
      success: false,
      message: 'Server error downloading CSV file'
    }, { status: 500 });
  }
}
