# Python 小學堂｜互動式練習平台

單檔網站（`index.html`），不需要建置或伺服器，直接用 GitHub Pages 發布。

## 上線步驟（約 5 分鐘）

1. 登入 GitHub，右上角 **＋ → New repository**。
2. Repository name 輸入 `petit-python`（想要簡短網址可用 `你的帳號.github.io`，見下方）。選 **Public**，按 **Create repository**。
3. 在新倉庫頁面按 **uploading an existing file**，把這個資料夾裡的 `index.html`、`.nojekyll`、`README.md` 拖進去（`.nojekyll` 若看不到，請開啟「顯示隱藏檔案」），按 **Commit changes**。
4. 進入 **Settings → Pages**。Source 選 **Deploy from a branch**，Branch 選 **main**、資料夾 **/(root)**，按 **Save**。
5. 等 1–2 分鐘，重新整理 Pages 頁面，頂端會出現網址：
   `https://你的帳號.github.io/petit-python/`

## 專屬網址

- 預設網址：`https://帳號.github.io/倉庫名/`
- 想要更短：把倉庫命名為 `帳號.github.io`，網址就是 `https://帳號.github.io/`
- 自訂網域（選用）：先買網域，再到 Settings → Pages → Custom domain 填入，並依畫面指示到網域商設定 DNS。

## 更新網站

之後有新版 `index.html`，到倉庫按 **Add file → Upload files** 覆蓋同名檔案並 Commit，約 1 分鐘後生效。

## 第一次開啟的注意事項

- 階段 2、3、4 的「程式應用練習」使用 Pyodide（瀏覽器內的 Python），**第一次執行**要下載約 10 MB，請稍等；之後會快取。需要網路連線（jsdelivr CDN）。
- pandas、matplotlib、Pillow 等單元會在第一次進入該單元的程式題時再額外下載套件。
- 階段 1 使用 Skulpt，載入較快。
- 本版已把程式題解鎖（`PYOK=true`）。若 Pyodide 在你的環境載入失敗，可在 `index.html` 搜尋 `const PYOK=true` 改回 `false`，程式題會再次鎖住，選擇題不受影響。

## 目前的限制

- 學生／老師／管理員三種角色與 AI 出題是示範畫面，沒有真正的登入或後端；作答進度只存在瀏覽器裡。
- Flask、Flet、tkinter、pygame 等都是「模擬環境」，用來檢查輸出，不會真的開視窗或啟動伺服器。

## 登入與老師端（Supabase）

網站已接上 Supabase（登入、作答紀錄、老師端、派發單元、後台）。**第一次使用要做這四步**：

1. **建立資料表：** Supabase 後台 → **SQL Editor** → **New query**，把 `supabase_setup.sql` 整份貼上，按 **Run**。
2. **關閉信箱驗證（班級使用建議）：** **Authentication → Sign In / Providers → Email**，把 **Confirm email** 關掉並 Save。不關的話，每位學生註冊後都要先去信箱點驗證連結才能登入。
3. **註冊你自己的帳號：** 打開網站，按右上角「登入／註冊」，用你的信箱註冊。
4. **把自己設為管理員：** 回到 SQL Editor，執行（把 email 換成你的）：
   ```sql
   update public.profiles set role = 'admin'
     where id = (select id from auth.users where email = 'your@email.com');
   ```
   重新整理網站後，右上角會出現「老師」「後台管理員」。之後在「後台管理員」頁可以把其他人的身分改成老師。

### 身分說明
- 一律先註冊為「學生」；只有管理員能把人升為老師或管理員（資料庫有權限規則擋住自行升級）。
- 學生看得到自己的紀錄與所屬班級的派發；老師看得到所有學生的紀錄、可派發與刪除派發；管理員另外能改身分與刪除題庫。
- 班級是註冊時自己填的文字，派發時要輸入完全相同的班級名稱。

### 注意
- 網站裡的 Supabase 金鑰是「publishable（可公開）」金鑰，放在網頁中是正常的；資料安全靠資料庫的權限規則（RLS），不要把 secret / service_role 金鑰放進任何檔案。
- 後台的「匯入題庫」目前只負責保存 JSON，尚未讓學生端顯示這些題目。

## 由管理員／老師建立帳號（不用學生自己註冊）

- 管理員可在「後台管理員」頁新增**老師**或**學生**帳號；老師可在「老師」頁新增**學生**帳號，也可以一次貼上整班名單（每行：`帳號,密碼,姓名,班級`）。
- 學生登入時，帳號欄可以只填帳號（例如 `s01`），不需要真的信箱；系統會自動補成 `s01@xiaoxuetang.app` 當作內部識別。
- 後台和老師頁的表格都有「重設密碼」按鈕（老師只能重設學生的）。

### 一次性設定：部署 `create-users` 函式
建立帳號需要 Supabase 的管理權限，這個權限只能放在 Supabase 裡，所以用一個小函式處理。
1. Supabase 後台左側選 **Edge Functions** → **Deploy a new function** → **Via Editor**。
2. 函式名稱填 `create-users`（要完全一樣）。
3. 把 `create-users.ts` 的內容整份貼進編輯器，按 **Deploy function**。
4. 不需要自己設定任何金鑰，Supabase 會自動提供。

### 建議：關閉公開註冊
Authentication → **Sign In / Providers** → 關閉 **Allow new users to sign up**。這樣只有管理員／老師建立的帳號能登入；已建立的帳號不受影響。
