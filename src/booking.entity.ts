import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';
@Entity()
export class Booking {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  guestName: string;

  @Column()
  mobile: string;

  @Column()
  roomType: string;

  @Column()
  checkIn: string;

  @Column({ default: 'Confirmed' })
  status: string;
@Column({ type: 'int', default: 0 })
  amount: number;

  @CreateDateColumn()
  createdAt: Date;
}