import { photos } from "./photos";

export const categoryNames = {
  mobiles: "Mobiles",
  laptops: "Laptops",
  tablets: "Tablets",
  audio: "Audio",
  "smart-watches": "Smart Watches",
  tv: "TV & Appliances",
  cameras: "Cameras",
  gaming: "Gaming",
  accessories: "Accessories",
  "home-lifestyle": "Home & Lifestyle",
  "smart-home": "Smart Home",
  deals: "Deals",
};

export function categoryName(id) {
  return categoryNames[id] || "Shop";
}

export const catalog = [
  { id: "iphone-15", name: "Apple iPhone 15 (128GB)", brand: "Apple", category: "mobiles", rating: 4.6, reviews: "12.8k", price: 57999, mrp: 79900, off: 28, image: photos.iphoneDark },
  { id: "galaxy-s24", name: "Samsung Galaxy S24", brand: "Samsung", category: "mobiles", rating: 4.5, reviews: "9k", price: 50999, mrp: 74999, off: 33, image: photos.samsung },
  { id: "pixel-8", name: "Google Pixel 8", brand: "Google", category: "mobiles", rating: 4.4, reviews: "2.1k", price: 52999, mrp: 76999, off: 31, image: photos.pixel },
  { id: "oneplus-12", name: "OnePlus 12", brand: "OnePlus", category: "mobiles", rating: 4.5, reviews: "3.4k", price: 54999, mrp: 69999, off: 21, image: photos.iphoneBlue },
  { id: "macbook-air-m3", name: "MacBook Air M3", brand: "Apple", category: "laptops", rating: 4.7, reviews: "1.8k", price: 89999, mrp: 114999, off: 22, image: photos.laptop },
  { id: "yoga-slim", name: "Lenovo Yoga Slim 7", brand: "Lenovo", category: "laptops", rating: 4.3, reviews: "900", price: 62999, mrp: 84999, off: 26, image: photos.laptop },
  { id: "ipad-10", name: "Apple iPad (10th Gen)", brand: "Apple", category: "tablets", rating: 4.6, reviews: "2.2k", price: 34999, mrp: 44900, off: 22, image: photos.tablet },
  { id: "tab-s9", name: "Samsung Galaxy Tab S9", brand: "Samsung", category: "tablets", rating: 4.4, reviews: "800", price: 52999, mrp: 69999, off: 24, image: photos.tablet },
  { id: "sony-wh", name: "Sony WH-CH520", brand: "Sony", category: "audio", rating: 4.4, reviews: "4k", price: 2999, mrp: 4999, off: 40, image: photos.headphones },
  { id: "realme-buds", name: "realme Buds T300", brand: "realme", category: "audio", rating: 4.0, reviews: "8k", price: 3249, mrp: 4499, off: 28, image: photos.buds },
  { id: "airpods-pro", name: "Apple AirPods Pro (2nd Gen)", brand: "Apple", category: "audio", rating: 4.6, reviews: "5.1k", price: 22999, mrp: 26900, off: 15, image: photos.buds },
  { id: "airdopes-141", name: "boAt Airdopes 141", brand: "boAt", category: "audio", rating: 4.2, reviews: "12k", price: 1399, mrp: 2999, off: 53, image: photos.airdopes },
  { id: "boat-wave", name: "boAt Wave Call Plus", brand: "boAt", category: "smart-watches", rating: 4.3, reviews: "6k", price: 4499, mrp: 6999, off: 35, image: photos.watch },
  { id: "noise-colorfit", name: "Noise ColorFit Pro", brand: "Noise", category: "smart-watches", rating: 4.1, reviews: "1.5k", price: 3999, mrp: 7999, off: 50, image: photos.watchGold },
  { id: "bravia-43", name: "Sony Bravia 43 inch 4K", brand: "Sony", category: "tv", rating: 4.5, reviews: "600", price: 42999, mrp: 59999, off: 28, image: photos.tv },
  { id: "crystal-43", name: "Samsung Crystal 43 inch", brand: "Samsung", category: "tv", rating: 4.3, reviews: "400", price: 31999, mrp: 44999, off: 29, image: photos.tv },
  { id: "alpha-zv", name: "Sony Alpha ZV-E10", brand: "Sony", category: "cameras", rating: 4.6, reviews: "300", price: 74999, mrp: 99999, off: 25, image: photos.camera },
  { id: "gopro-hero", name: "GoPro HERO", brand: "GoPro", category: "cameras", rating: 4.2, reviews: "200", price: 24999, mrp: 32999, off: 24, image: photos.camera },
  { id: "dualsense", name: "Sony DualSense Controller", brand: "Sony", category: "gaming", rating: 4.7, reviews: "2.5k", price: 4999, mrp: 5990, off: 17, image: photos.gamepad },
  { id: "xbox-pad", name: "Xbox Wireless Controller", brand: "Microsoft", category: "gaming", rating: 4.4, reviews: "900", price: 5490, mrp: 6990, off: 21, image: photos.gamepad },
  { id: "usb-c-cable", name: "Apple USB-C Charge Cable", brand: "Apple", category: "accessories", rating: 4.3, reviews: "1.5k", price: 1499, mrp: 2499, off: 40, image: photos.cables },
  { id: "anker-charger", name: "Anker 20W Charger", brand: "Anker", category: "accessories", rating: 4.5, reviews: "3.2k", price: 999, mrp: 1999, off: 50, image: photos.cables },
  { id: "diffuser", name: "Philips Aroma Diffuser", brand: "Philips", category: "home-lifestyle", rating: 4.1, reviews: "700", price: 1299, mrp: 2499, off: 48, image: photos.lifestyle },
  { id: "desk-lamp", name: "Wipro Desk Lamp", brand: "Wipro", category: "home-lifestyle", rating: 4.0, reviews: "400", price: 899, mrp: 1999, off: 55, image: photos.lifestyle },
  { id: "smart-plug", name: "Wipro Smart Plug", brand: "Wipro", category: "smart-home", rating: 4.4, reviews: "2.1k", price: 799, mrp: 1499, off: 47, image: photos.smartHome },
  { id: "smart-bulb", name: "Syska Smart Bulb", brand: "Syska", category: "smart-home", rating: 4.2, reviews: "900", price: 499, mrp: 999, off: 50, image: photos.smartHome },
];

// Sub-categories (PDF section 2: "browse categories and sub-categories"). With the API
// they come from GET /categories as a tree.
export const subCategories = {
  mobiles: [["iphone", "iPhone"], ["android-phones", "Android phones"]],
  laptops: [["macbooks", "MacBooks"], ["windows-laptops", "Windows laptops"]],
  tablets: [["ipad", "iPad"], ["android-tablets", "Android tablets"]],
  audio: [["headphones", "Headphones"], ["earbuds", "Wireless earbuds"]],
  "smart-watches": [["calling-watches", "Calling watches"], ["fitness", "Fitness watches"]],
  tv: [["4k-tv", "4K TVs"], ["led-tv", "LED TVs"]],
  cameras: [["mirrorless", "Mirrorless"], ["action", "Action cameras"]],
  gaming: [["controllers", "Controllers"]],
  accessories: [["cables", "Cables"], ["chargers", "Chargers"]],
  "home-lifestyle": [["wellness", "Wellness"], ["lighting", "Lighting"]],
  "smart-home": [["smart-plugs", "Smart plugs"], ["smart-lighting", "Smart lighting"]],
};

export function subCategoryName(categoryId, subId) {
  return (subCategories[categoryId] || []).find(([id]) => id === subId)?.[1] || "";
}

// Sub-category and units in stock for each product. Stock comes from the seller's listing.
const details = {
  "iphone-15": ["iphone", 14], "galaxy-s24": ["android-phones", 22], "pixel-8": ["android-phones", 3], "oneplus-12": ["android-phones", 18],
  "macbook-air-m3": ["macbooks", 6], "yoga-slim": ["windows-laptops", 9],
  "ipad-10": ["ipad", 12], "tab-s9": ["android-tablets", 7],
  "sony-wh": ["headphones", 40], "realme-buds": ["earbuds", 25], "airpods-pro": ["earbuds", 11], "airdopes-141": ["earbuds", 60],
  "boat-wave": ["calling-watches", 80], "noise-colorfit": ["fitness", 30],
  "bravia-43": ["4k-tv", 4], "crystal-43": ["led-tv", 8],
  "alpha-zv": ["mirrorless", 5], "gopro-hero": ["action", 0],
  dualsense: ["controllers", 16], "xbox-pad": ["controllers", 2],
  "usb-c-cable": ["cables", 120], "anker-charger": ["chargers", 90],
  diffuser: ["wellness", 35], "desk-lamp": ["lighting", 0],
  "smart-plug": ["smart-plugs", 70], "smart-bulb": ["smart-lighting", 150],
};
for (const item of catalog) {
  const [sub, stock] = details[item.id] || ["", 10];
  item.sub = sub;
  item.stock = stock;
}

export const LOW_STOCK = 5;

// Units left for a product or a cart line (cart lines of variants use "<id>-<variant>").
export function stockOf(id) {
  const item = findCatalogItem(id);
  return item ? item.stock : null;
}

export function stockLabel(stock) {
  if (stock === null || stock === undefined) return { tone: "ok", text: "In stock" };
  if (stock <= 0) return { tone: "out", text: "Out of stock" };
  if (stock <= LOW_STOCK) return { tone: "low", text: `Only ${stock} left` };
  return { tone: "ok", text: "In stock" };
}

export function findCatalogItem(id) {
  if (!id) return null;
  return catalog.find((item) => item.id === id) || catalog.find((item) => id.startsWith(`${item.id}-`)) || null;
}

export const priceBands = [
  { id: "under-5", label: "Under ₹5,000", test: (item) => item.price < 5000 },
  { id: "5-20", label: "₹5,000 – ₹20,000", test: (item) => item.price >= 5000 && item.price < 20000 },
  { id: "20-50", label: "₹20,000 – ₹50,000", test: (item) => item.price >= 20000 && item.price < 50000 },
  { id: "over-50", label: "₹50,000 & above", test: (item) => item.price >= 50000 },
];

const coupons = {
  GADGET10: { type: "percent", value: 10, label: "10% off" },
  BABA500: { type: "flat", value: 500, min: 1999, label: "₹500 off" },
  WELCOME: { type: "flat", value: 1000, min: 9999, label: "₹1,000 off" },
};

export function quoteCoupon(code, subtotal) {
  const key = (code || "").trim().toUpperCase();
  if (!key) return { ok: false, amount: 0, code: "", message: "Enter a coupon code." };
  const coupon = coupons[key];
  if (!coupon) return { ok: false, amount: 0, code: key, message: "This coupon code is not valid." };
  if (coupon.min && subtotal < coupon.min) {
    return {
      ok: false,
      amount: 0,
      code: key,
      message: `Add items worth ₹${coupon.min.toLocaleString("en-IN")} to use ${key}.`,
    };
  }
  const amount = coupon.type === "percent" ? Math.round((subtotal * coupon.value) / 100) : coupon.value;
  return { ok: true, amount: Math.min(amount, subtotal), code: key, message: `${coupon.label} applied.` };
}
