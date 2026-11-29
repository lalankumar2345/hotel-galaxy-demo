import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as nodemailer from 'nodemailer';
import { Room } from './room.entity';
import { Admin } from './admin.entity';
import { Booking } from './booking.entity';

@Injectable()
export class AppService implements OnModuleInit {
  constructor(
    @InjectRepository(Room)
    private roomRepository: Repository<Room>,
    @InjectRepository(Admin)
    private adminRepository: Repository<Admin>,
    @InjectRepository(Booking)
    private bookingRepository: Repository<Booking>,
  ) {}

  // वेबसाइट चालू होते ही डिफ़ॉल्ट Admin अकाउंट बनाएगा
  async onModuleInit() {
    const adminCount = await this.adminRepository.count();
    if (adminCount === 0) {
      const defaultAdmin = this.adminRepository.create({
        username: 'admin',
        email: 'lalankumar2345@gmail.com',
        password: 'admin123',
      });
      await this.adminRepository.save(defaultAdmin);
    }
  }

  // अपने आप चेक-आउट करने वाला फंक्शन
  async checkAutoCheckout() {
    const bookedRooms = await this.roomRepository.find({
      where: { isBooked: true },
    });
    const today = new Date().toLocaleDateString('en-CA', {
      timeZone: 'Asia/Kolkata',
    });

    for (const room of bookedRooms) {
      if (room.checkOutDate && room.checkOutDate <= today) {
        room.isBooked = false;
        room.guestName = '';
        room.mobileNumber = '';
        room.checkInDate = '';
        room.checkOutDate = '';
        await this.roomRepository.save(room);
      }
    }
  }

  // सभी 18 कमरे लाने के लिए
  async getAllRooms(): Promise<Room[]> {
    await this.checkAutoCheckout();
    return this.roomRepository.find({ order: { roomNumber: 'ASC' } });
  }

  // केवल खाली कमरे लाने के लिए
  async getAvailableRooms(): Promise<Room[]> {
    await this.checkAutoCheckout();
    return this.roomRepository.find({
      where: { isBooked: false },
      order: { roomNumber: 'ASC' },
    });
  }

  // कमरा बुक करने के लिए (कमाई और 20 साल की हिस्ट्री के साथ)
  async bookRoom(
    id: number,
    guestName: string,
    mobileNumber: string,
    checkInDate: string,
    checkOutDate: string,
    amount: number = 0,
  ) {
    await this.roomRepository.update(id, {
      isBooked: true,
      guestName,
      mobileNumber,
      checkInDate,
      checkOutDate,
    });

    const room = await this.roomRepository.findOne({ where: { id } });
    const newBooking = this.bookingRepository.create({
      roomNumber: room ? String(room.roomNumber) : String(id),
      guestName,
      mobile: mobileNumber,
      checkInDate,
      checkOutDate,
      amount: Number(amount) || 0,
    } as any);
    await this.bookingRepository.save(newBooking);
  }

  // कमरा खाली (Checkout) करने के लिए
  async checkoutRoom(id: number) {
    await this.roomRepository.update(id, {
      isBooked: false,
      guestName: '',
      mobileNumber: '',
      checkInDate: '',
      checkOutDate: '',
    });
  }

  // ==========================================
  // Admin Login और Email OTP रिकवरी के फंक्शन
  // ==========================================

  // 1. Admin Login जांचने के लिए
  async validateAdmin(
    username: string,
    password: string,
  ): Promise<Admin | null> {
    return this.adminRepository.findOne({ where: { username, password } });
  }

  // 2. Email पर 6-अंकों का OTP भेजने के लिए
  async sendPasswordOtp(email: string): Promise<boolean> {
    const admin = await this.adminRepository.findOne({ where: { email } });
    if (!admin) return false;

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiry = new Date(Date.now() + 10 * 60 * 1000);

    admin.resetOtp = otp;
    admin.otpExpiry = expiry;
    await this.adminRepository.save(admin);

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: 'lalankumar2345@gmail.com',
        pass: 'gfkfpmacrqjhlvod',
      },
    });

    await transporter.sendMail({
      from: '"Hotel Galaxy Sultanganj" <lalankumar2345@gmail.com>',
      to: email,
      subject: 'Admin Password Reset OTP - Hotel Galaxy',
      text: `Hotel Galaxy Admin Password Reset ke liye aapka OTP hai: ${otp}. Yah 10 minute tak valid hai.`,
    });

    return true;
  }

  // 3. OTP वेरिफाई करके नया पासवर्ड सेट करने के लिए
  async verifyOtpAndResetPassword(
    email: string,
    otp: string,
    newPassword: string,
  ): Promise<boolean> {
    const admin = await this.adminRepository.findOne({
      where: { email, resetOtp: otp },
    });
    if (!admin || !admin.otpExpiry || admin.otpExpiry < new Date()) {
      return false;
    }

    admin.password = newPassword;
    admin.resetOtp = '';
    await this.adminRepository.save(admin);
    return true;
  }

  // 4. 20 साल की बुकिंग हिस्ट्री और कुल कमाई निकालने के लिए
  async getDashboardStats(selectedYear?: string) {
    const currentYear = new Date().getFullYear();
    const twentyYearsAgo = new Date();
    twentyYearsAgo.setFullYear(currentYear - 20);

    const allBookings = await this.bookingRepository.find({
      order: { createdAt: 'DESC' },
    });

    let history = allBookings.filter(
      (b: any) => new Date(b.createdAt) >= twentyYearsAgo,
    );

    if (selectedYear && selectedYear !== 'all') {
      history = history.filter(
        (b: any) =>
          new Date(b.createdAt).getFullYear().toString() === selectedYear,
      );
    }

    const totalEarning = history.reduce(
      (sum: number, item: any) => sum + (Number(item.amount) || 0),
      0,
    );

    const yearsList: number[] = [];
    for (let i = 0; i < 20; i++) {
      yearsList.push(currentYear - i);
    }

    return {
      history,
      totalEarning,
      yearsList,
      selectedYear: selectedYear || 'all',
    };
  }
}