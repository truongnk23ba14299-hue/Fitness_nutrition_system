import {
  LayoutDashboard,
  User,
  Package,
  Calendar,
  ShoppingBag,
  Clock,
  Activity,
  Apple,
  TrendingUp,
  Bell,
  CreditCard,
  KeyRound,
  Users,
  CheckCircle2,
  Receipt,
  Search,
  Settings,
  Layers,
  Box,
  FileText,
  ClipboardList,
  Salad,
  Scale,
  MessagesSquare,
  Inbox,
  Dumbbell,
  ScanLine,
} from 'lucide-react';

// Cấu hình điều hướng duy nhất cho portal: Sidebar, tiêu đề Topbar và thanh tab di động đều đọc từ đây.
// title/subtitle dùng cho Topbar; label dùng cho menu.
export const NAV_BY_ROLE = {
  ROLE_CLIENT: [
    {
      group: 'Overview',
      items: [
        { path: '/client/dashboard', label: 'Overview', icon: LayoutDashboard, title: 'Overview', subtitle: 'Your workouts, nutrition and package' },
        { path: '/client/notifications', label: 'Notifications', icon: Bell, title: 'Notifications', subtitle: 'Reminders and updates from the gym' },
        { path: '/client/profile', label: 'Profile & BMI', icon: User, title: 'Profile & body stats', subtitle: 'Height, weight and health metrics' },
      ],
    },
    {
      group: 'Training',
      items: [
        { path: '/client/workout-plan', label: 'Workout plan', icon: Activity, title: 'Workout plan', subtitle: 'Exercise program built by your trainer' },
        { path: '/client/book-pt', label: 'Book a PT', icon: Calendar, title: 'Book a trainer', subtitle: 'Choose a trainer and a 1-on-1 time slot' },
        { path: '/client/my-bookings', label: 'My bookings', icon: Clock, title: 'PT bookings', subtitle: 'Booked sessions and their status' },
        { path: '/client/progress', label: 'Body progress', icon: TrendingUp, title: 'Body progress', subtitle: 'Weight and measurements over time' },
      ],
    },
    {
      group: 'Nutrition',
      items: [
        { path: '/client/nutrition-plan', label: 'Meal plan', icon: Apple, title: 'Nutrition plan', subtitle: 'Meals and macro split' },
        { path: '/client/diary', label: 'Calorie diary', icon: ClipboardList, title: 'Workout & calorie diary', subtitle: 'Calories in and out every day' },
        { path: '/client/meals', label: 'Meal library', icon: Salad, title: 'Meal library', subtitle: 'Calories and macros for clean meals' },
        { path: '/client/consultation', label: 'Ask your trainer', icon: MessagesSquare, title: 'Nutrition coaching', subtitle: 'Chat directly with your assigned trainer' },
      ],
    },
    {
      group: 'Account',
      items: [
        { path: '/client/my-packages', label: 'Packages & QR code', icon: Package, title: 'My packages', subtitle: 'Membership term and check-in code' },
        { path: '/client/my-orders', label: 'Orders', icon: ShoppingBag, title: 'Orders', subtitle: 'Track your supplement orders' },
        { path: '/client/payment-history', label: 'Payment history', icon: CreditCard, title: 'Payment history', subtitle: 'Your past transactions' },
        { path: '/client/settings', label: 'Change password', icon: KeyRound, title: 'Account security', subtitle: 'Change your sign-in password' },
      ],
    },
  ],
  ROLE_TRAINER: [
    {
      group: 'Schedule',
      items: [
        { path: '/trainer/dashboard', label: 'Overview', icon: LayoutDashboard, title: 'Teaching overview', subtitle: 'This week’s sessions and clients' },
        { path: '/trainer/schedule', label: 'Schedule', icon: Calendar, title: 'My schedule', subtitle: 'Free slots and client bookings' },
        { path: '/trainer/sessions', label: 'Session attendance', icon: CheckCircle2, title: 'Session attendance', subtitle: 'Mark sessions as completed' },
        { path: '/trainer/clients', label: 'Clients', icon: Users, title: 'Clients', subtitle: 'Client body stats and goals' },
      ],
    },
    {
      group: 'Coaching',
      items: [
        { path: '/trainer/workout-builder', label: 'Workout builder', icon: Activity, title: 'Workout builder', subtitle: 'Exercises, sets and reps' },
        { path: '/trainer/nutrition-builder', label: 'Meal plan builder', icon: Apple, title: 'Meal plan builder', subtitle: 'Calorie plans for clients' },
        { path: '/trainer/consultations', label: 'Nutrition coaching', icon: MessagesSquare, title: 'Nutrition coaching', subtitle: 'Message inbox with clients' },
        { path: '/trainer/profile', label: 'Trainer profile', icon: User, title: 'Trainer profile', subtitle: 'Certifications and coaching experience' },
      ],
    },
  ],
  ROLE_STAFF: [
    {
      group: 'Front desk',
      items: [
        { path: '/staff/dashboard', label: 'Shift overview', icon: LayoutDashboard, title: 'Shift overview', subtitle: 'Today’s check-ins and bookings' },
        { path: '/staff/check-in', label: 'Check-in', icon: ScanLine, title: 'Member check-in', subtitle: 'Scan a code or search by phone number' },
        { path: '/staff/pos', label: 'Point of sale', icon: Receipt, title: 'Point of sale', subtitle: 'Activate packages for walk-in customers' },
        { path: '/staff/lookup', label: 'Member lookup', icon: Search, title: 'Member lookup', subtitle: 'Find customer records quickly' },
      ],
    },
    {
      group: 'Scheduling',
      items: [
        { path: '/staff/bookings', label: 'PT bookings', icon: Calendar, title: 'PT bookings', subtitle: 'Confirm and assign sessions' },
        { path: '/staff/leads', label: 'Leads', icon: Inbox, title: 'Leads', subtitle: 'Visitors who left their details on the website' },
      ],
    },
  ],
  ROLE_ADMIN: [
    {
      group: 'Reports',
      items: [
        { path: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard, title: 'Admin overview', subtitle: 'Revenue, members and operations' },
        { path: '/admin/reports', label: 'Analytics', icon: FileText, title: 'Analytics', subtitle: 'Finance and growth trends' },
      ],
    },
    {
      group: 'Member',
      items: [
        { path: '/admin/users', label: 'Users', icon: Users, title: 'Users', subtitle: 'Accounts and roles' },
        { path: '/admin/trainers', label: 'Trainer', icon: User, title: 'Trainer', subtitle: 'Trainer list and ratings' },
        { path: '/admin/package-enrollments', label: 'Memberships', icon: Layers, title: 'Memberships', subtitle: 'Membership contracts and revenue' },
        { path: '/admin/leads', label: 'Leads', icon: Inbox, title: 'Leads', subtitle: 'Visitors who left their details on the website' },
      ],
    },
    {
      group: 'Kinh doanh',
      items: [
        { path: '/admin/packages', label: 'Packages', icon: Package, title: 'Packages', subtitle: 'Pricing and benefits per package' },
        { path: '/admin/products', label: 'Products', icon: Box, title: 'Shop products', subtitle: 'Supplements and accessories' },
        { path: '/admin/orders', label: 'Orders', icon: ShoppingBag, title: 'Orders', subtitle: 'Review and process orders' },
        { path: '/admin/reconciliation', label: 'Reconciliation', icon: Scale, title: 'Payment reconciliation', subtitle: 'Duplicate, late transfers and refunds', badgeKey: 'reconciliation' },
        { path: '/admin/equipments', label: 'Equipment', icon: Dumbbell, title: 'Gym equipment', subtitle: 'Machines and exercise guides' },
      ],
    },
    {
      group: 'System',
      items: [
        { path: '/admin/settings', label: 'Settings', icon: Settings, title: 'System settings', subtitle: 'Policies, vouchers and club info' },
      ],
    },
  ],
};

// Trang không nằm trong menu nhưng vẫn cần tiêu đề
const EXTRA_TITLES = {
  '/client/checkout': { title: 'Buy a package', subtitle: 'Confirm and pay via VietQR' },
};

const ALL_ITEMS = [
  ...Object.values(NAV_BY_ROLE).flatMap((sections) => sections.flatMap((s) => s.items)),
];

export const getPageHeader = (pathname) => {
  const extra = Object.keys(EXTRA_TITLES).find((p) => pathname.startsWith(p));
  if (extra) return EXTRA_TITLES[extra];
  const match = ALL_ITEMS
    .filter((item) => pathname === item.path || pathname.startsWith(`${item.path}/`))
    .sort((a, b) => b.path.length - a.path.length)[0];
  return match ? { title: match.title, subtitle: match.subtitle } : { title: 'FitLife', subtitle: '' };
};

// Thanh tab di động chọn theo khu vực đang xem (không theo role), để admin xem /staff vẫn thấy tab lễ tân.
// `qr: true` là nút giữa mở thẻ check-in.
export const BOTTOM_TABS = {
  client: [
    { path: '/client/dashboard', label: 'Home', icon: LayoutDashboard },
    { path: '/client/workout-plan', label: 'Train', icon: Dumbbell },
    { qr: true, label: 'QR code' },
    { path: '/client/nutrition-plan', label: 'Eat', icon: Salad },
  ],
  trainer: [
    { path: '/trainer/dashboard', label: 'Overview', icon: LayoutDashboard },
    { path: '/trainer/schedule', label: 'Schedule', icon: Calendar },
    { path: '/trainer/clients', label: 'Clients', icon: Users },
    { path: '/trainer/workout-builder', label: 'Workouts', icon: Activity },
  ],
  staff: [
    { path: '/staff/dashboard', label: 'Shift', icon: LayoutDashboard },
    { path: '/staff/check-in', label: 'Check-in', icon: ScanLine },
    { path: '/staff/pos', label: 'POS', icon: Receipt },
    { path: '/staff/bookings', label: 'PT bookings', icon: Calendar },
  ],
  admin: [
    { path: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
    { path: '/admin/packages', label: 'Packages', icon: Package },
    { path: '/admin/orders', label: 'Orders', icon: ShoppingBag },
    { path: '/admin/users', label: 'Users', icon: Users },
  ],
};

export const getArea = (pathname) => {
  const seg = pathname.split('/')[1];
  return BOTTOM_TABS[seg] ? seg : 'client';
};

export const ROLE_LABEL = {
  ROLE_CLIENT: 'Member',
  ROLE_TRAINER: 'Trainer',
  ROLE_STAFF: 'Front desk',
  ROLE_ADMIN: 'Administrator',
};
