import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError, asyncHandler, idParams, sendData } from '../utils/http.js';
const router = Router();
idParams(router, 'productId', 'cartItemId');
const itemQuery = `SELECT ci.id AS cart_item_id,ci.product_id,ci.quantity,p.product_name,p.price,p.discount_percent,p.image_url,p.stock_quantity FROM cart_items ci JOIN carts c ON c.id=ci.cart_id JOIN products p ON p.id=ci.product_id`;
router.use(requireAuth);
router.get('/', asyncHandler(async(req,res)=>{
  const c=await query('SELECT id FROM carts WHERE user_id=$1',[req.user.id]);
  if(!c.rowCount) return res.json({success:true,items:[]});
  const rows=await query(`${itemQuery} WHERE c.user_id=$1 ORDER BY ci.id`,[req.user.id]);
  res.json({success:true,items:rows.rows.map(x=>({...x,id:x.product_id,cart_item_id:x.cart_item_id,name:x.product_name,title:x.product_name,price:Number(x.price)*(1-Number(x.discount_percent)/100),qty:x.quantity,quantity:x.quantity,image:x.image_url}))});
}));
router.post('/', asyncHandler(async(req,res)=>{
  const {productId,quantity}=z.object({productId:z.coerce.number().int().positive().optional(),product_id:z.coerce.number().int().positive().optional(),quantity:z.coerce.number().int().min(1).max(99)}).transform(v=>({...v,productId:v.productId??v.product_id})).refine(v=>!!v.productId).parse(req.body);
  const result=await withTransaction(async(client)=>{
    const p=await client.query('SELECT id,stock_quantity,is_active FROM products WHERE id=$1 FOR UPDATE',[productId]);
    if(!p.rowCount||!p.rows[0].is_active) throw new AppError(404,'រកមិនឃើញផលិតផល');
    const c=await client.query('INSERT INTO carts(user_id) VALUES($1) ON CONFLICT(user_id) DO UPDATE SET updated_at=NOW() RETURNING id',[req.user.id]);
    const old=await client.query('SELECT quantity FROM cart_items WHERE cart_id=$1 AND product_id=$2',[c.rows[0].id,productId]);
    const next=(old.rows[0]?.quantity||0)+quantity;
    if(next>p.rows[0].stock_quantity) throw new AppError(400,'ស្តុកមិនគ្រប់គ្រាន់');
    await client.query(`INSERT INTO cart_items(cart_id,product_id,quantity) VALUES($1,$2,$3) ON CONFLICT(cart_id,product_id) DO UPDATE SET quantity=EXCLUDED.quantity`,[c.rows[0].id,productId,next]);
    return c.rows[0].id;
  });
  const rows=await query(`${itemQuery} WHERE c.id=$1 ORDER BY ci.id`,[result]);
  res.status(201).json({success:true,items:rows.rows.map(x=>({...x,id:x.product_id,cart_item_id:x.cart_item_id,name:x.product_name,title:x.product_name,price:Number(x.price)*(1-Number(x.discount_percent)/100),qty:x.quantity,quantity:x.quantity,image:x.image_url}))});
}));
router.patch('/:productId', asyncHandler(async(req,res)=>{
  const {quantity}=z.object({quantity:z.coerce.number().int().min(1).max(99)}).parse(req.body);
  const updated=await query(`UPDATE cart_items ci SET quantity=$1 FROM carts c WHERE ci.cart_id=c.id AND c.user_id=$2 AND ci.product_id=$3 RETURNING ci.id`,[quantity,req.user.id,req.params.productId]);
  if(!updated.rowCount) throw new AppError(404,'រកមិនឃើញទំនិញក្នុងកន្ត្រក');
  const rows=await query(`${itemQuery} WHERE c.user_id=$1 ORDER BY ci.id`,[req.user.id]);
  res.json({success:true,items:rows.rows.map(x=>({...x,id:x.product_id,cart_item_id:x.cart_item_id,name:x.product_name,title:x.product_name,price:Number(x.price)*(1-Number(x.discount_percent)/100),qty:x.quantity,quantity:x.quantity,image:x.image_url}))});
}));
router.delete('/', asyncHandler(async(req,res)=>{await query('DELETE FROM cart_items ci USING carts c WHERE ci.cart_id=c.id AND c.user_id=$1',[req.user.id]);res.json({success:true,items:[]});}));
router.delete('/:cartItemId', asyncHandler(async(req,res)=>{
  await query('DELETE FROM cart_items ci USING carts c WHERE ci.cart_id=c.id AND c.user_id=$1 AND ci.product_id=$2',[req.user.id,req.params.cartItemId]);
  const rows=await query(`${itemQuery} WHERE c.user_id=$1 ORDER BY ci.id`,[req.user.id]);
  res.json({success:true,items:rows.rows.map(x=>({...x,id:x.product_id,cart_item_id:x.cart_item_id,name:x.product_name,title:x.product_name,price:Number(x.price)*(1-Number(x.discount_percent)/100),qty:x.quantity,quantity:x.quantity,image:x.image_url}))});
}));
export default router;
