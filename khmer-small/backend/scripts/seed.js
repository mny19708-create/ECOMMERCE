import { pool } from '../src/config/db.js';
const categories=[['Crafts & Krama','crafts-krama','ក្រមា សូត្រ និងសិប្បកម្មធ្វើដោយដៃ'],['Food & Spices','food-spices','ម្រេចកំពត ស្ករត្នោត និងគ្រឿងទេសខ្មែរ'],['Health & Beauty','health-beauty','ផលិតផលធម្មជាតិសម្រាប់សុខភាព និងសម្រស់'],['Souvenir Gift Sets','souvenir-gift-sets','កញ្ចប់អំណោយពិសេសពីកម្ពុជា']];
const products=[
['crafts-krama','ក្រមាខ្មែរប្រពៃណី (Krama)','ក្រមាខ្មែរធ្វើដោយដៃ',8,80,0,'https://images.unsplash.com/photo-1606760227091-3dd870d97f1d?w=500',320,4.9],
['crafts-krama','កន្សែងសូត្រខ្មែរ (Silk Scarf)','កន្សែងសូត្រខ្មែរ',35,20,10,'https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=500',140,4.8],
['food-spices','ម្រេចកំពតខ្មៅ (Kampot Black Pepper)','ម្រេចកំពតគុណភាពល្អ',6.5,120,0,'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=500',410,4.9],
['food-spices','ស្ករត្នោតធម្មជាតិ (Palm Sugar)','ស្ករត្នោតធម្មជាតិពីកម្ពុជា',4,90,0,'https://images.unsplash.com/photo-1581441363689-1f3c3c414635?w=500',260,4.7],
['health-beauty','សាប៊ូរុក្ខជាតិក្លិនរំដួល (Herbal Soap)','សាប៊ូធម្មជាតិ',3.5,150,15,'https://images.unsplash.com/photo-1607006344380-b6775a0824a7?w=500',180,4.6],
['health-beauty','ប្រេងដូងត្រជាក់បរិសុទ្ធ (Coconut Oil)','ប្រេងដូងធម្មជាតិ',7,60,0,'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=500',210,4.8],
['souvenir-gift-sets','កញ្ចប់អំណោយ Khmer Premium Set','កញ្ចប់អំណោយពិសេស',25,30,20,'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=500',95,5],
['souvenir-gift-sets','ចម្លាក់ឈើក្បាច់ខ្មែរ (Wood Carving)','ចម្លាក់ឈើសិប្បកម្មខ្មែរ',18,15,0,'https://images.unsplash.com/photo-1582555172866-f73bb12a2ab3?w=500',70,4.7],
['food-spices','ទឹកឃ្មុំព្រៃធម្មជាតិ (Wild Honey)','ទឹកឃ្មុំព្រៃធម្មជាតិ',12,45,5,'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=500',190,4.9],
['crafts-krama','កាបូបត្បាញពីស្លឹកត្នោត (Palm Handbag)','កាបូបធ្វើដោយដៃ',15,50,0,'https://images.unsplash.com/photo-1544816155-12df9643f363?w=500',110,4.8]
];
try{
 for(const c of categories) await pool.query('INSERT INTO categories(category_name,slug,description) VALUES($1,$2,$3) ON CONFLICT(slug) DO NOTHING',c);
 for(const p of products) await pool.query(`INSERT INTO products(category_id,product_name,description,price,stock_quantity,discount_percent,image_url,sold_count,average_rating) SELECT id,$2::text,$3::text,$4::numeric,$5::int,$6::numeric,$7::text,$8::int,$9::numeric FROM categories WHERE slug=$1::text AND NOT EXISTS(SELECT 1 FROM products WHERE product_name=$2::text)`,p);
 console.log('Seed data inserted.');
}catch(e){console.error('Seed failed:',e.message);process.exitCode=1;}finally{await pool.end();}
