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
