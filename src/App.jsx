import { useEffect } from 'react';
import { Route, Routes } from 'react-router-dom';
import { refreshBooks } from './lib/books.js';
import { usePollSync } from './lib/sync.js';
import Layout from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import BookList from './pages/BookList.jsx';
import BookDetail from './pages/BookDetail.jsx';
import Cart from './pages/Cart.jsx';
import Checkout from './pages/Checkout.jsx';
import OrderSuccess from './pages/OrderSuccess.jsx';
import OrderTracking from './pages/OrderTracking.jsx';
import Terms from './pages/Terms.jsx';
import About from './pages/About.jsx';
import Account from './pages/Account.jsx';
import SellBack from './pages/SellBack.jsx';
import ComingSoon from './pages/ComingSoon.jsx';
import Community from './pages/Community.jsx';
import CommunityPost from './pages/CommunityPost.jsx';
import Contact from './pages/Contact.jsx';
import PublicProfile from './pages/PublicProfile.jsx';
import Admin from './pages/Admin.jsx';

export default function App() {
  useEffect(() => {
    refreshBooks();
  }, []);
  usePollSync(['books'], refreshBooks);

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="tat-ca-sach" element={<BookList mode="all" />} />
        <Route path="tim-kiem" element={<BookList mode="search" />} />
        <Route path="book/:slug" element={<BookDetail />} />
        <Route path="gio-hang" element={<Cart />} />
        <Route path="thanh-toan" element={<Checkout />} />
        <Route path="dat-hang-thanh-cong" element={<OrderSuccess />} />
        <Route path="theo-doi-don-hang" element={<OrderTracking />} />
        <Route path="dieu-khoan" element={<Terms />} />
        <Route path="ve-chung-toi" element={<About />} />
        <Route path="ban-lai-sach" element={<SellBack />} />
        <Route path="tai-khoan" element={<Account />} />
        <Route path="tai-khoan/:section" element={<Account />} />
        <Route path="cong-dong" element={<Community />} />
        <Route path="cong-dong/:postId" element={<CommunityPost />} />
        <Route path="lien-he" element={<Contact />} />
        <Route path="u/:username" element={<PublicProfile />} />
        <Route path="quan-tri" element={<Admin />} />
        {/* Danh mục ở đường dẫn gốc, ví dụ /tinh-cam (docs/product.md mục 5) */}
        <Route path=":categorySlug" element={<BookList mode="category" />} />
        <Route path="*" element={<ComingSoon title="Không tìm thấy trang" />} />
      </Route>
    </Routes>
  );
}
