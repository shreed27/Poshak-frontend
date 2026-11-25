export const INITIAL_ORDERS = [
  {
    orderId: 'PSK-89241',
    status: 'active', // 'active' | 'completed' | 'cancelled'
    serviceName: 'Wash & Crisp Steam Iron',
    serviceCategory: 'wash-iron',
    laundromatName: 'Pohsak Care Facility',
    laundromatArea: 'Direct Doorstep Hub',
    itemsCount: 8,
    weightKg: 3.2,
    totalAmount: 268,
    paymentMethod: 'Pay on Delivery (UPI/Cash)',
    paymentStatus: 'Pending Delivery',
    pickupSlot: 'Today, 02:00 PM - 03:00 PM',
    deliveryEstimate: 'Today, 08:15 PM (6h Blitz)',
    placedAt: 'Today, 01:45 PM',
    currentStep: 3, // 0 to 5
    pickupOtp: '4892',
    deliveryOtp: '7153',
    rider: {
      name: 'Vikram Singh',
      phone: '+91 98765 43210',
      vehicle: 'Pohsak EV-12 (KA-01-EQ-9812)',
      rating: '4.9 ★',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80'
    },
    pickupAddress: 'Flat 304, Palm Grove Apts, 12th Main Rd, HAL 2nd Stage, Indiranagar, Bengaluru - 560038',
    specialInstructions: 'Starch shirts lightly. Keep whites strictly separate in soft RO wash.',
    steps: [
      { step: 0, label: 'Order Confirmed', time: '01:45 PM', desc: 'Partner assigned & digital tamper-bag generated', done: true },
      { step: 1, label: 'Hamper Picked Up', time: '02:20 PM', desc: 'Rider Vikram weighed & sealed digital tamper lock (3.2 kg)', done: true },
      { step: 2, label: 'RO Soft Wash & Sanitization', time: '03:15 PM', desc: 'Hypoallergenic bio-enzymes & zero fabric shrinkage cycle', done: true },
      { step: 3, label: 'Italian Steam Pressing', time: 'In Progress', desc: 'Boiler steam vacuum press on wooden hangers', done: true, active: true },
      { step: 4, label: 'Out for Delivery', time: 'Est. 07:30 PM', desc: 'Captain en route to Indiranagar doorstep', done: false },
      { step: 5, label: 'Delivered Fresh & Crispy', time: 'Est. 08:15 PM', desc: 'Enjoy your clean, fragrant wardrobe!', done: false }
    ],
    itemsList: [
      { name: 'Formal Office Shirts', count: 4, type: 'piece' },
      { name: 'Cotton Trousers / Chinos', count: 2, type: 'piece' },
      { name: 'Casual T-Shirts', count: 2, type: 'piece' }
    ]
  },
  {
    orderId: 'PSK-81045',
    status: 'completed',
    serviceName: 'Sneaker Spa & Shoe Whitening',
    serviceCategory: 'shoe-spa',
    laundromatName: 'Pohsak Sneaker Lab',
    laundromatArea: 'Direct Doorstep Hub',
    itemsCount: 2,
    weightKg: 1.6,
    totalAmount: 398,
    paymentMethod: 'Pohsak Wallet',
    paymentStatus: 'Paid',
    pickupSlot: '13 Oct, 11:00 AM',
    deliveryEstimate: '14 Oct, 05:00 PM',
    placedAt: '13 Oct 2026',
    deliveredAt: '14 Oct 2026, 04:30 PM',
    currentStep: 5,
    pickupAddress: 'Flat 304, Palm Grove Apts, 12th Main Rd, HAL 2nd Stage, Indiranagar, Bengaluru - 560038',
    rating: 5,
    reviewText: 'My white Nike Dunks and suede loafers look straight out of the box! Zero chemical residue.',
    steps: [
      { step: 0, label: 'Order Confirmed', done: true },
      { step: 1, label: 'Picked Up', done: true },
      { step: 2, label: 'Deep Ultrasonic Clean', done: true },
      { step: 3, label: 'Midsole Whitening & UV Sterilization', done: true },
      { step: 4, label: 'Out for Delivery', done: true },
      { step: 5, label: 'Delivered', time: '14 Oct, 04:30 PM', done: true }
    ],
    itemsList: [
      { name: 'Nike Dunk Low (White/Navy)', count: 1, type: 'pair' },
      { name: 'Suede Driving Loafers (Brown)', count: 1, type: 'pair' }
    ]
  },
  {
    orderId: 'PSK-76512',
    status: 'completed',
    serviceName: 'Premium Silk Saree & Suit Dry Clean',
    serviceCategory: 'dry-clean',
    laundromatName: 'Pohsak Couture & Silk Care',
    laundromatArea: 'Direct Doorstep Hub',
    itemsCount: 3,
    weightKg: 2.1,
    totalAmount: 647,
    paymentMethod: 'Google Pay (UPI)',
    paymentStatus: 'Paid',
    pickupSlot: '08 Oct, 09:30 AM',
    deliveryEstimate: '10 Oct, 06:00 PM',
    placedAt: '08 Oct 2026',
    deliveredAt: '10 Oct 2026, 05:15 PM',
    currentStep: 5,
    pickupAddress: 'Flat 304, Palm Grove Apts, 12th Main Rd, HAL 2nd Stage, Indiranagar, Bengaluru - 560038',
    rating: 5,
    reviewText: 'Handled my wedding Kanjeevaram saree and Italian wool blazer with extreme care. Came back with protective dust covers.',
    steps: [
      { step: 0, label: 'Order Confirmed', done: true },
      { step: 1, label: 'Picked Up', done: true },
      { step: 2, label: 'Hydrocarbon Eco Dry Clean', done: true },
      { step: 3, label: 'Form Steam Finishing', done: true },
      { step: 4, label: 'Out for Delivery', done: true },
      { step: 5, label: 'Delivered', time: '10 Oct, 05:15 PM', done: true }
    ],
    itemsList: [
      { name: 'Pure Zari Kanjeevaram Saree', count: 1, type: 'piece' },
      { name: '2-Piece Raymond Wool Suit', count: 1, type: 'set' },
      { name: 'Silk Dupatta', count: 1, type: 'piece' }
    ]
  }
];

export const INITIAL_ADDRESSES = [
  {
    id: 'addr-1',
    label: 'Home',
    isDefault: true,
    flatBuilding: 'Flat 304, Palm Grove Apts',
    streetArea: '12th Main Rd, HAL 2nd Stage, Indiranagar',
    landmark: 'Near 100ft Road Corner House',
    city: 'Bengaluru',
    pincode: '560038',
    tag: 'Primary'
  },
  {
    id: 'addr-2',
    label: 'Work / Studio',
    isDefault: false,
    flatBuilding: '4th Floor, WeWork Galaxy',
    streetArea: '43 Residency Road, Shanthala Nagar',
    landmark: 'Opposite Garuda Mall',
    city: 'Bengaluru',
    pincode: '560025',
    tag: 'Work'
  },
  {
    id: 'addr-3',
    label: 'Parents House',
    isDefault: false,
    flatBuilding: '#42, 14th Main, 2nd Block',
    streetArea: 'Jayanagar',
    landmark: 'Near Madhavan Park',
    city: 'Bengaluru',
    pincode: '560011',
    tag: 'Family'
  }
];

export const INITIAL_TRANSACTIONS = [
  {
    id: 'tx-101',
    type: 'credit',
    amount: 150,
    title: 'Welcome Joining Bonus',
    desc: 'Credited on Google One-Tap verification',
    date: 'Today, 01:00 PM',
    status: 'Completed'
  },
  {
    id: 'tx-102',
    type: 'debit',
    amount: 268,
    title: 'Order PSK-89241 Reserved',
    desc: 'Wash & Crisp Steam Iron',
    date: 'Today, 01:45 PM',
    status: 'Hold for Delivery'
  },
  {
    id: 'tx-103',
    type: 'credit',
    amount: 50,
    title: 'Referral Cash Bonus',
    desc: 'Friend Rohan signed up using your code',
    date: '12 Oct 2026',
    status: 'Completed'
  },
  {
    id: 'tx-104',
    type: 'credit',
    amount: 500,
    title: 'Wallet Top-Up via UPI',
    desc: 'Added via GPay (HDFC Bank)',
    date: '10 Oct 2026',
    status: 'Completed'
  }
];

// The launch catalogue. Prices come from the database (admin-editable); these supply images/copy and act as the offline/demo catalogue.
// `onRequest` services have no fixed price: the customer asks for a quote and the admin replies with one.
export const QUICK_SERVICES = [
  {
    id: 'wash-fold',
    name: 'Wash & Fold',
    category: 'Daily Wear',
    price: '₹59/kg',
    unitPrice: 59,
    unit: 'kg',
    turnaround: '24 Hours',
    rating: '',
    image: '/images/services/wash-fold.jpg',
    desc: 'Everyday clothes, towels and bedsheets. Washed, dried and folded.'
  },
  {
    id: 'wash-iron',
    name: 'Wash, Fold & Iron',
    category: 'Workwear',
    price: '₹89/kg',
    unitPrice: 89,
    unit: 'kg',
    turnaround: '24 Hours',
    rating: '',
    image: '/images/services/wash-iron.jpg',
    desc: 'Washed, dried and steam pressed. Shirts, trousers and office wear.'
  },
  {
    id: 'alteration-dry-clean',
    name: 'Alteration & Dry Cleaning',
    category: 'Specialist care',
    price: 'Price on request',
    unitPrice: 0,
    unit: 'pc',
    onRequest: true,
    turnaround: 'Price on request',
    rating: '',
    image: '/images/services/alteration-dry-clean.jpg',
    desc: 'Suits, sarees, lehengas, hems and fittings. Tell us what you need and we send a price.'
  }
];

export const TIME_SLOTS = [
  { id: 'slot-1', time: '07:00 AM - 09:00 AM', label: 'Morning First Slot', badge: 'High Availability' },
  { id: 'slot-2', time: '09:00 AM - 11:00 AM', label: 'Mid-Morning Slot', badge: 'Popular' },
  { id: 'slot-3', time: '01:00 PM - 03:00 PM', label: 'Afternoon Quiet Slot', badge: 'Fastest Dispatch' },
  { id: 'slot-4', time: '04:00 PM - 06:00 PM', label: 'Evening Return Slot', badge: 'After Work' },
  { id: 'slot-5', time: '07:00 PM - 09:00 PM', label: 'Late Evening Slot', badge: 'Express 6h Blitz' }
];

export const PROMO_CODES = [
  { code: 'POSHAKGOLD', discount: 20, type: 'percent', desc: '20% OFF for Gold Pass members' },
  { code: 'BENGALURU150', discount: 150, type: 'flat', desc: 'Flat ₹150 OFF on first 3 orders' },
  { code: 'BLITZFREE', discount: 49, type: 'flat', desc: 'Free express express upgrade' }
];
