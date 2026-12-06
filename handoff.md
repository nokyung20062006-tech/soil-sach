# Soil Sách – Handoff

_Last updated: 06/12/2026 (Community added)_

## 1. The goal

Build the demo website for **Soil Sách** ("Sách cũ, chuyện mới."), a second-hand bookshop, for the group project in the Thương mại điện tử course (Trường Đại học Ngoại thương, Phân hiệu TP. Hồ Chí Minh).

- **Stack:** plain React with Vite and react-router-dom. No Wix and no backend.
- **Data:** the books come from `data/books.json`. Cart, orders, accounts, Điểm Xanh, sell-back requests and reviews are saved in the browser (`localStorage`).
- **Single source of truth:** the three spec docs in `docs/`. `docs/product.md` section 2 governs the shared rules (colors, fonts, breakpoints, how prices and dates are written).
- **Ground rules:** they're in `CLAUDE.md`. In short:
  - All on-screen text is in Vietnamese.
  - Nothing gets made up. Open items stay as `[TBD: ...]`.
  - Every payment and social login is fake and labeled "Demo".
  - There's one copy of each book, so there's no quantity picker.

## 2. Current state

Run it with `npm install`, then `npm run dev`, then open http://localhost:5173. `npm run build` passes.

| Page | Route | Status | Spec |
| :-- | :-- | :-- | :-- |
| Home | `/` | Done | product.md §4 |
| All books | `/tat-ca-sach` | Done: filters, sorting, search box | product.md §5 |
| Category (×6) | `/tinh-cam`, `/van-hoc-kinh-dien`, … | Done | product.md §5 |
| Search | `/tim-kiem?tu-khoa=` | Done: ignores accents | product.md §5A |
| Book detail | `/book/:slug` | Done: favorites, review form | product.md §6 |
| Login / Sign-up / Forgot password | pop-up window | Done | product.md §3 |
| Cart | `/gio-hang` | Done | pa.md §1 |
| Checkout | `/thanh-toan` | Done: Điểm Xanh, prefilled details | pa.md §2 |
| Order confirmation | `/dat-hang-thanh-cong?ma=` | Done | pa.md §3 |
| Order tracking | `/theo-doi-don-hang` | Done | pa.md §4 |
| Terms | `/dieu-khoan` | Done: text copied word for word | pa.md §5 |
| About us | `/ve-chung-toi` | Done | pa.md §6 |
| Account (8 sections) | `/tai-khoan/:section` | Done, including "Bài đăng của tôi" with edit and delete | page-specs.md §4.4–4.7 |
| Sell back | `/ban-lai-sach` | Done, plus a request tracker in Account | page-specs.md §1 |
| Community | `/cong-dong`, `/cong-dong/:postId` | Done: feed, filters, search, post detail, comments, write/edit/delete posts, 5 sample posts | page-specs.md §3 |
| **Contact** | `/lien-he` | **Not built** (placeholder page) | page-specs.md §2 |
| **Public profile** | `/u/:username` | **Not built** (placeholder page) | page-specs.md §4.3 |
| 404 page | `*` | Simple placeholder. The spec doesn't describe one yet | product.md §9 |

**Demo helpers.** These aren't in the spec; they exist because there's no admin page:

- **The footer link "Đặt lại dữ liệu demo"** clears orders, the cart, accounts, reviews and sell-back requests, and puts sold books back on sale.
- **Order tracking** has a "Demo" button that moves an order to its next status.
- **Account → Bán lại sách** has "Demo" buttons that move a request along: start review, send a quote with a typed number of points, confirm the books arrived, and complete (which adds the points).
- **The Google and Facebook buttons** log into the demo account **Nguyễn Minh Anh** (@minhanh). It starts with 30 Điểm Xanh, listed in the history as "Điểm demo ban đầu".
- **The sell-back form** has a "Dùng ảnh minh họa (Demo)" button that adds 3 placeholder photos.

**Not git-tracked.** There's no repository yet, so nothing is committed.

## 3. Active files

```
soil-sach/
├── CLAUDE.md                 rules Claude reads every session
├── handoff.md                this file
├── docs/                     specs (product.md, pa.md, page-specs.md)
├── data/books.json           the 15 books, SOIL-001…015 (only #1 has full details; the rest marked [TBD])
├── public/logo-mark.png      logo mark cropped from the original Logo.png
├── index.html, vite.config.js, package.json
└── src/
    ├── main.jsx, App.jsx     providers and all routes (pages still to build are in the TODO list in App.jsx)
    ├── styles.css            all styles, with color and spacing variables from product.md §2
    ├── lib/
    │   ├── constants.js      SHIPPING_FEE, categories, condition scale, sort options and price ranges
    │   ├── format.js         money 55.000đ, dates DD/MM/YYYY, accent-free search text
    │   ├── books.js          book lookup, search, related books, the sold-books overlay
    │   ├── cart.jsx          cart (React context, saved in the browser)
    │   ├── orders.js         orders, SS-YYYYMMDD-NNN codes, status steps, resetDemoData()
    │   ├── auth.jsx          demo accounts, login pop-up control, favorites, Điểm Xanh
    │   ├── buyback.js        sell-back requests, statuses, drafts
    │   └── community.js      posts, comments, likes, the 5 sample posts and members, search/filters, content-rule check
    ├── content/terms.js      Terms text copied from pa.md §5.3 (keep in sync with the doc)
    ├── components/           Layout, BookCard, LoginModal, ReviewForm, Community (post card, comments, composer), ui.jsx (now also Avatar)
    └── pages/                one file per page (see the table above)
```

There's also a launch config one folder up, at `Claude Code Ecommerce/.claude/launch.json`. It's for the preview pane in the Claude app, which only looks for it in the session folder.

## 4. Changes made

1. **Tooling.** Claude Code was installed through npm, with npm's global folder moved to `~/.npm-global` and that folder added to the PATH in `~/.zshrc`.
2. **Project setup.** The `soil-sach/` folder holds `CLAUDE.md` and copies of the three spec docs (the originals in `~/Downloads` are unchanged), plus the Vite + React project. `books.json` was generated from the table in product.md §8.
3. **Shopping pages:** Home, All books, Category and Search with filters and sorting, Book detail, Cart.
4. **Checkout flow:** Checkout, Order confirmation, Order tracking. An order checks that its books are still available, creates its code, marks its books "ĐÃ BÁN" across the site, and isn't duplicated if the confirmation page is reloaded.
5. **Content pages:** Terms (copied by script, with a table of contents and links that jump to a section) and About us.
6. **Accounts:**
   - Login, sign-up and forgot-password in a pop-up window. After login it finishes what you were doing.
   - The avatar menu in the header.
   - The Account page with profile editing, Điểm Xanh history, orders, favorites, saved addresses and security.
   - At checkout, Điểm Xanh is capped at 20% of the book total (19 points on a 95.000đ order).
7. **Sell back:** the full page and form, login without losing your input, drafts, and the 8-status tracker in Account. Points are added when a request is completed.
8. **Community (page-specs.md §3):**
   - Feed with the pinned Soil Sách announcement first, search (ignores accents; title, body, hashtags, tagged book), type chips, hashtag filter, and a sidebar with popular hashtags, most-mentioned books and new members. Desktop loads more on scroll; phone/tablet get a "Xem thêm" button (page size 5).
   - Post detail at `/cong-dong/:postId` with image gallery, likes, "Chia sẻ liên kết" (copies the link), and 2-level comments (a reply to a reply joins the same thread), "Tác giả" / "Soil Sách" labels, 300-character fold, 500-character box with counter.
   - "Viết bài" pop-up (full screen on phones) with all §3.7 fields and errors. Posts and comments with a phone number or external link are refused (§3.8).
   - Liking, commenting and writing ask for login first and finish the action afterwards.
   - The 5 sample posts from §3.9. Minh Anh's post belongs to the demo account, so it shows in Account → Bài đăng của tôi.
   - Homepage block 10 shows the 3 newest posts. "Đặt lại dữ liệu demo" also restores the sample posts.
   - `Avatar` moved from `Account.jsx` to `components/ui.jsx`.

## 5. What failed + why

| What happened | Why | Status |
| :-- | :-- | :-- |
| `npm install -g @anthropic-ai/claude-code` failed with `EACCES` | The global npm folder `/usr/local/lib/node_modules` belongs to the system | Fixed by moving npm's global folder into your home folder (no sudo) |
| npm skipped Claude Code's setup script | npm doesn't run packages' setup scripts unless they're allowed | Fixed by reinstalling with `--allow-scripts=@anthropic-ai/claude-code` |
| `Logo.png` couldn't be used as is | It's a screenshot with a dashed line and extra margins | It was cropped to `public/logo-mark.png`. **Please supply a clean logo file** |
| The preview pane didn't find the launch config | The app only reads `.claude/launch.json` from the session folder | Moved to `Claude Code Ecommerce/.claude/launch.json` |
| The first page load crashed ("destroy is not a function") | The scroll-to-top code in `Layout.jsx` returned a value where React expects a cleanup function | Fixed. Old copies of this error can still appear in the console from earlier page loads |
| Card badges overlapped on phones | Two badges at the top of a narrow card | Fixed: they stack on screens under 640px |
| A favorite clicked while logged out wasn't saved after login | The action ran before the new login was saved, so it updated nobody | Fixed: account updates now use the current session directly (`auth.jsx`) |
| Clicking the Terms link at checkout lost the form in the preview pane | `target="_blank"` opened in the same tab in the app's preview pane | Not a problem in a normal browser. Left as is |
| Console errors saying `useCart(...)` / `useAuth(...)` is null | They appeared while files were being hot-reloaded mid-edit | Not a real bug: a fresh page load has no errors |
| A sample post showed "Vừa xong" and sorted above newer posts | Its fixed date was later than the current time | Sample dates moved to 05/12/2026 or earlier, and future times now show the date |
| Logging in through "Thích" un-liked the post | The demo account was already in the sample likes | The demo account starts with no likes |
| **Not tested** | "Lưu nháp" on the sell-back form; choosing real photo files on the sell-back, profile-avatar and Community forms | Should be checked by hand |

**Known limits, by design:**
- Photos on the sell-back form are recorded by file name only, because the browser's storage is too small for images.
- Reviews are saved as "waiting for approval" and never appear, because there's no admin page to approve them.
- The unsaved-profile warning doesn't catch clicks on header links (it would need a different router setup).
- Province, district and ward are text boxes, because there's no address list to choose from.
- Community photos are also stored by file name only. Posts go live at once (the spec's proposal for the open [TBD]); there's no admin hide, so the "hidden post" message in §3.8 isn't shown.
- Community search doesn't look inside comments (the spec's proposal for that [TBD]).

## 6. Next step

1. **Build Liên hệ (Contact)** from page-specs.md §2.
2. **Build the public profile** `/u/:username` from page-specs.md §4.3. Community already links author names there. Reuse `PostCard` and `postsByAuthor` / `memberById` from `src/lib/community.js`; the sample members are @minhanh, @ngocdiep and @baongoc.
3. **Your team needs to settle the [TBD] list** in product.md §10, then the code can be updated:
   - Shipping fee: change `SHIPPING_FEE` in `src/lib/constants.js`.
   - Dispatch time and return / refund deadlines.
   - Contact details and social media links.
   - The sell-back points pricing rule, shipping and meetup details.
   - The Community page name and whether posts need approval (page-specs.md §3.3, §3.7).
   - Real data for books #2–15 in `data/books.json`, and real photos (the `cover` and `photos` fields).
4. **Before the demo:**
   - Search the code for `TBD`.
   - Test all 3 screen sizes (desktop, tablet, phone) and the Vietnamese accents.
   - Click "Đặt lại dữ liệu demo" to start clean.
   - Consider `git init` and a first commit.
