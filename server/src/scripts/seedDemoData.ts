import dotenv from 'dotenv';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { ROLES } from '../constants/roles';
import { PAYMENT_STATUS } from '../constants/statuses';
import { AuditLog } from '../models/AuditLog';
import { CafeCategory } from '../models/CafeCategory';
import { CafeInventoryItem } from '../models/CafeInventoryItem';
import { CafeMenuItem } from '../models/CafeMenuItem';
import { CafeOrder } from '../models/CafeOrder';
import { Notification } from '../models/Notification';
import { Payment } from '../models/Payment';
import { User } from '../models/User';

dotenv.config();

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to run demo seed script in production.');
  process.exit(1);
}

const DEMO_USERS = [
  { fullName: 'Admin User', email: 'admin@studyclub.in', role: ROLES.SUPER_ADMIN },
  { fullName: 'Priya Nair', email: 'manager@studyclub.in', role: ROLES.MANAGER },
  { fullName: 'Ravi Kumar', email: 'staff@studyclub.in', role: ROLES.STAFF },
  { fullName: 'Sneha Reddy', email: 'staff2@studyclub.in', role: ROLES.STAFF },
  { fullName: 'Aarav Sharma', email: 'student@studyclub.in', role: ROLES.STUDENT },
  { fullName: 'Ananya Iyer', email: 'ananya.demo@studyclub.in', role: ROLES.STUDENT },
  { fullName: 'Rohan Verma', email: 'rohan.demo@studyclub.in', role: ROLES.STUDENT },
  { fullName: 'Kavya Menon', email: 'kavya.demo@studyclub.in', role: ROLES.STUDENT },
  { fullName: 'Vikram Patel', email: 'vikram.demo@studyclub.in', role: ROLES.STUDENT },
];

const DEMO_CATEGORIES = [
  { name: 'Breakfast', description: 'Fresh morning favorites and South Indian classics' },
  { name: 'Meals', description: 'Wholesome study bowls and balanced lunches' },
  { name: 'Biryani', description: 'Aromatic dum biryanis served with raita' },
  { name: 'Snacks', description: 'Light bites for focused study sessions' },
  { name: 'Fast Food', description: 'Burgers, pizzas, wraps, and crispy fries' },
  { name: 'Beverages', description: 'Specialty coffee, iced teas, and fresh juices' },
  { name: 'Desserts', description: 'Sweet treats, cakes, and brownies' },
];

const DEMO_MENU_ITEMS = [
  { name: 'Masala Dosa', category: 'Breakfast', price: 90, prep: 10, desc: 'Crispy golden dosa with spiced potato filling and chutneys', img: 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=800&q=80' },
  { name: 'Idli Sambar', category: 'Breakfast', price: 65, prep: 6, desc: 'Steamed fluffy idlis served with hot sambar and coconut chutney', img: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=800&q=80' },
  { name: 'Avocado Toast', category: 'Breakfast', price: 140, prep: 7, desc: 'Sourdough toast topped with smashed avocado and herbs', img: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=800&q=80' },
  { name: 'Veg Thali Bowl', category: 'Meals', price: 180, prep: 15, desc: 'Balanced rice, dal tadka, paneer curry, and salad bowl', img: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80' },
  { name: 'Quinoa Harvest Salad', category: 'Meals', price: 165, prep: 8, desc: 'Fresh greens, roasted veggies, quinoa, and lemon dressing', img: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80' },
  { name: 'Creamy Alfredo Pasta', category: 'Meals', price: 210, prep: 14, desc: 'Penne pasta tossed in rich parmesan cream sauce', img: 'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=800&q=80' },
  { name: 'Hyderabadi Veg Biryani', category: 'Biryani', price: 190, prep: 15, desc: 'Fragrant basmati rice layered with spiced vegetables and saffron', img: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80' },
  { name: 'Paneer Dum Biryani', category: 'Biryani', price: 220, prep: 16, desc: 'Slow-cooked biryani with marinated paneer cubes and raita', img: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80' },
  { name: 'Classic Veg Sandwich', category: 'Snacks', price: 95, prep: 7, desc: 'Grilled triple-layer sandwich with mint chutney and cheese', img: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=800&q=80' },
  { name: 'Peri Peri Fries', category: 'Snacks', price: 99, prep: 6, desc: 'Crispy golden fries dusted with zesty peri peri seasoning', img: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=800&q=80' },
  { name: 'Hakka Noodles', category: 'Snacks', price: 135, prep: 10, desc: 'Wok-tossed noodles with crisp bell peppers and soy glaze', img: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80' },
  { name: 'Classic Veg Burger', category: 'Fast Food', price: 129, prep: 10, desc: 'Crispy herb patty, fresh lettuce, tomato, and house sauce', img: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80' },
  { name: 'Margherita Pizza', category: 'Fast Food', price: 249, prep: 15, desc: 'Stone-baked crust with fresh basil, mozzarella, and tomato sauce', img: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=800&q=80' },
  { name: 'Paneer Tikka Wrap', category: 'Fast Food', price: 159, prep: 9, desc: 'Char-grilled paneer wrapped with crunchy slaw and mint mayo', img: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=800&q=80' },
  { name: 'Cappuccino', category: 'Beverages', price: 120, prep: 4, desc: 'Rich double espresso topped with velvety steamed milk foam', img: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=80' },
  { name: 'Cold Brew Coffee', category: 'Beverages', price: 145, prep: 3, desc: '18-hour slow-steeped smooth cold brew over ice', img: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=80' },
  { name: 'Masala Chai', category: 'Beverages', price: 45, prep: 4, desc: 'Aromatic spiced Indian tea brewed with ginger and cardamom', img: 'https://images.unsplash.com/photo-1571934811356-5cc061b6821f?auto=format&fit=crop&w=800&q=80' },
  { name: 'Fresh Mango Smoothie', category: 'Beverages', price: 130, prep: 4, desc: 'Chilled Alphonso mango blended with yogurt and honey', img: 'https://images.unsplash.com/photo-1546173159-315724a31696?auto=format&fit=crop&w=800&q=80' },
  { name: 'Chocolate Fudge Cake', category: 'Desserts', price: 140, prep: 3, desc: 'Decadent dark chocolate layer cake slice', img: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=800&q=80' },
  { name: 'Walnut Brownie', category: 'Desserts', price: 110, prep: 3, desc: 'Warm fudgy brownie studded with toasted walnuts', img: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=800&q=80' },
];

const DEMO_INVENTORY = [
  { name: 'Espresso Coffee Beans', category: 'Beverages', quantity: 2, unit: 'kg', minStock: 5, supplierName: 'Blue Tokai Roasters' },
  { name: 'Full Cream Milk', category: 'Dairy', quantity: 18, unit: 'L', minStock: 8, supplierName: 'Amul Dairy' },
  { name: 'Mozzarella Cheese', category: 'Dairy', quantity: 2, unit: 'kg', minStock: 4, supplierName: 'Heritage Foods' },
  { name: 'Basmati Rice', category: 'Grains', quantity: 25, unit: 'kg', minStock: 10, supplierName: 'India Gate Suppliers' },
  { name: 'Fresh Tomatoes', category: 'Produce', quantity: 3, unit: 'kg', minStock: 6, supplierName: 'Local Farm Mart' },
  { name: 'Burger Buns', category: 'Bakery', quantity: 40, unit: 'pcs', minStock: 15, supplierName: 'Sunrise Bakery' },
];

async function seedDemoData() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/the_study_club';
  await mongoose.connect(uri);

  const hashedPassword = await bcrypt.hash('Password123!', 10);
  const userMap = new Map<string, mongoose.Types.ObjectId>();

  for (const u of DEMO_USERS) {
    const doc = await User.findOneAndUpdate(
      { email: u.email },
      { fullName: u.fullName, email: u.email, password: hashedPassword, role: u.role, isActive: true },
      { upsert: true, new: true }
    );
    userMap.set(u.email, doc._id as mongoose.Types.ObjectId);
  }

  const categoryMap = new Map<string, mongoose.Types.ObjectId>();
  for (const c of DEMO_CATEGORIES) {
    const normalizedName = c.name.trim().toLowerCase();
    const doc = await CafeCategory.findOneAndUpdate(
      { normalizedName },
      { name: c.name, normalizedName, description: c.description, status: 'ACTIVE' },
      { upsert: true, new: true }
    );
    categoryMap.set(c.name, doc._id as mongoose.Types.ObjectId);
  }

  const menuMap = new Map<string, { _id: mongoose.Types.ObjectId; name: string; price: number }>();
  for (const item of DEMO_MENU_ITEMS) {
    const catId = categoryMap.get(item.category);
    if (!catId) continue;
    const normalizedName = item.name.trim().toLowerCase();
    const doc = await CafeMenuItem.findOneAndUpdate(
      { normalizedName, category: catId },
      {
        name: item.name,
        normalizedName,
        category: catId,
        description: item.desc,
        price: item.price,
        imageUrl: item.img,
        preparationTimeMinutes: item.prep,
        status: 'ACTIVE',
      },
      { upsert: true, new: true }
    );
    menuMap.set(item.name, { _id: doc._id as mongoose.Types.ObjectId, name: doc.name, price: doc.price });
  }

  for (const inv of DEMO_INVENTORY) {
    const normalizedName = inv.name.trim().toLowerCase();
    await CafeInventoryItem.findOneAndUpdate(
      { normalizedName },
      { ...inv, normalizedName, status: 'ACTIVE' },
      { upsert: true, new: true }
    );
  }

  const studentId = userMap.get('student@studyclub.in')!;
  const staffId = userMap.get('staff@studyclub.in')!;
  const burger = menuMap.get('Classic Veg Burger')!;
  const coffee = menuMap.get('Cappuccino')!;
  const pizza = menuMap.get('Margherita Pizza')!;
  const biryani = menuMap.get('Hyderabadi Veg Biryani')!;

  const sampleOrders = [
    { orderNumber: 'DEMO-1001', status: 'NEW', location: { type: 'TABLE' as const, label: 'Table T3' }, items: [{ m: burger, q: 1 }, { m: coffee, q: 1 }] },
    { orderNumber: 'DEMO-1002', status: 'PREPARING', location: { type: 'CABIN' as const, label: 'Cabin C2' }, items: [{ m: pizza, q: 1 }] },
    { orderNumber: 'DEMO-1003', status: 'READY', location: { type: 'TABLE' as const, label: 'Table T1' }, items: [{ m: biryani, q: 1 }, { m: coffee, q: 1 }] },
    { orderNumber: 'DEMO-1004', status: 'OUT_FOR_DELIVERY', location: { type: 'CABIN' as const, label: 'Cabin C5' }, items: [{ m: burger, q: 2 }] },
    { orderNumber: 'DEMO-1005', status: 'DELIVERED', location: { type: 'TABLE' as const, label: 'Table T4' }, items: [{ m: coffee, q: 2 }] },
    { orderNumber: 'DEMO-1006', status: 'COMPLETED', location: { type: 'PICKUP' as const, label: 'Counter' }, items: [{ m: pizza, q: 1 }, { m: coffee, q: 1 }] },
  ];

  for (const ord of sampleOrders) {
    const existing = await CafeOrder.findOne({ orderNumber: ord.orderNumber });
    if (existing) continue;
    const orderItems = ord.items.map(({ m, q }) => ({
      menuItem: m._id,
      name: m.name,
      unitPrice: m.price,
      quantity: q,
      lineTotal: m.price * q,
    }));
    const created = await CafeOrder.create({
      orderNumber: ord.orderNumber,
      student: studentId,
      handledBy: ord.status !== 'NEW' ? staffId : undefined,
      items: orderItems,
      deliveryLocation: ord.location,
      totalAmount: orderItems.reduce((s, i) => s + i.lineTotal, 0),
      status: ord.status,
      statusHistory: [{ status: ord.status, changedAt: new Date() }],
    });

    if (ord.status === 'COMPLETED' || ord.status === 'DELIVERED') {
      await Payment.findOneAndUpdate(
        { transactionRef: `PAY-${ord.orderNumber}` },
        {
          user: studentId,
          amount: created.totalAmount,
          currency: 'INR',
          method: 'UPI',
          transactionRef: `PAY-${ord.orderNumber}`,
          status: PAYMENT_STATUS.PAID,
          paidAt: new Date(),
        },
        { upsert: true }
      );
    }
  }

  await Notification.findOneAndUpdate(
    { user: studentId, title: 'Welcome to THE STUDY CLUB Café' },
    {
      user: studentId,
      title: 'Welcome to THE STUDY CLUB Café',
      message: 'Browse our newly seeded menu and track orders live.',
      type: 'INFO',
      link: '/dashboard/student/cafe',
    },
    { upsert: true }
  );

  await AuditLog.findOneAndUpdate(
    { action: 'SEED_DEMO_DATA', resource: 'SYSTEM' },
    { actor: userMap.get('admin@studyclub.in'), action: 'SEED_DEMO_DATA', resource: 'SYSTEM' },
    { upsert: true }
  );

  console.log('Seeded demo users, 7 categories, 20 menu items, 6 inventory items, and 6 café orders.');
  await mongoose.disconnect();
}

seedDemoData().catch((err) => {
  console.error(err);
  process.exit(1);
});
