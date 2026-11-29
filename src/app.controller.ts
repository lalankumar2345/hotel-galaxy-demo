import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Res,
  Req,
  Render,
  Query,
} from '@nestjs/common';
import type { Response, Request } from 'express';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  // 1. मुख्य वेबसाइट होमपेज (कस्टमर के लिए)
  @Get()
  @Render('index')
  async home() {
    const rooms = await this.appService.getAllRooms();
    const availableRooms = await this.appService.getAvailableRooms();
    return { rooms, availableRooms };
  }

  // 2. कस्टमर द्वारा होमपेज से ऑनलाइन कमरा बुक करने के लिए
  @Post('book')
  async customerBookRoom(@Body() body: any, @Res() res: Response) {
    await this.appService.bookRoom(
      Number(body.roomId),
      body.guestName,
      body.mobileNumber,
      body.checkInDate,
      body.checkOutDate,
      Number(body.amount) || 0,
    );
    return res.redirect('/#booking');
  }

  // ==========================================
  // Admin Login, Dashboard और OTP Password Recovery
  // ==========================================

  // 3. Admin Login पेज दिखाएं
  @Get('admin/login')
  @Render('admin-login')
  adminLoginPage() {
    return { error: null, message: null };
  }

  // 4. Admin Login चेक करें
  @Post('admin/login')
  async adminLogin(@Body() body: any, @Res() res: Response) {
    const admin = await this.appService.validateAdmin(
      body.username,
      body.password,
    );
    if (admin) {
      res.cookie('admin_logged_in', 'true');
      return res.redirect('/admin');
    }
    return res.render('admin-login', {
      error: 'Galat User ID ya Password!',
      message: null,
    });
  }

  // 5. Admin Dashboard दिखाएं (18 रूम + 20 साल की हिस्ट्री + कुल कमाई)
  @Get('admin')
  async adminDashboard(
    @Req() req: Request,
    @Res() res: Response,
    @Query('year') year?: string,
  ) {
    if (req.cookies['admin_logged_in'] !== 'true') {
      return res.redirect('/admin/login');
    }

    const rooms = await this.appService.getAllRooms();
    const availableRooms = await this.appService.getAvailableRooms();
    const totalRooms = rooms.length;
    const availableCount = availableRooms.length;
    const bookedCount = totalRooms - availableCount;

    const stats = await this.appService.getDashboardStats(year);

    return res.render('admin-dashboard', {
      rooms,
      availableRooms,
      totalRooms,
      availableCount,
      bookedCount,
      history: stats.history,
      totalEarning: stats.totalEarning,
      yearsList: stats.yearsList,
      selectedYear: stats.selectedYear,
    });
  }

  // 6. Admin Dashboard से Walk-in / Reception बुकिंग करें
  @Post('admin/book')
  async adminBookRoom(
    @Body() body: any,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    if (req.cookies['admin_logged_in'] !== 'true') {
      return res.redirect('/admin/login');
    }

    await this.appService.bookRoom(
      Number(body.roomId),
      body.guestName,
      body.mobileNumber,
      body.checkInDate,
      body.checkOutDate,
      Number(body.amount) || 0,
    );
    return res.redirect('/admin');
  }

  // 7. Admin Dashboard से Room Checkout (खाली) करें
  @Post('admin/checkout/:id')
  async adminCheckout(
    @Param('id') id: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    if (req.cookies['admin_logged_in'] !== 'true') {
      return res.redirect('/admin/login');
    }

    await this.appService.checkoutRoom(Number(id));
    return res.redirect('/admin');
  }

  // 8. Forgot Password पेज दिखाएं
  @Get('admin/forgot-password')
  @Render('forgot-password')
  forgotPasswordPage() {
    return { error: null, message: null, email: '' };
  }

  // 9. रजिस्टर्ड Email पर 6-अंकों का OTP भेजें
  @Post('admin/send-otp')
  async sendOtp(@Body() body: any, @Res() res: Response) {
    const sent = await this.appService.sendPasswordOtp(body.email);
    if (sent) {
      return res.render('forgot-password', {
        email: body.email,
        message: 'Aapke Email par 6-digit OTP bhej diya gaya hai.',
        error: null,
      });
    }
    return res.render('forgot-password', {
      email: '',
      message: null,
      error: 'Yah Email ID registered nahi hai!',
    });
  }

  // 10. OTP वेरिफाई करें और नया पासवर्ड सेट करें
  @Post('admin/reset-password')
  async resetPassword(@Body() body: any, @Res() res: Response) {
    const success = await this.appService.verifyOtpAndResetPassword(
      body.email,
      body.otp,
      body.newPassword,
    );
    if (success) {
      return res.render('admin-login', {
        error: null,
        message: 'Password badal gaya! Ab naye password se login karein.',
      });
    }
    return res.render('forgot-password', {
      email: body.email,
      message: null,
      error: 'Galat OTP ya OTP expire ho chuka hai!',
    });
  }

  // 11. Admin Logout
  @Get('admin/logout')
  adminLogout(@Res() res: Response) {
    res.clearCookie('admin_logged_in');
    return res.redirect('/admin/login');
  }
}