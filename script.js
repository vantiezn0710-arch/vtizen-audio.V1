
const $ = id => document.getElementById(id);

const stories = []; // Thêm dữ liệu truyện tại đây.
const favorites = new Set();
const history = [];
const comments = {};

let currentStory = null;
let currentChapter = 0;
let selectedGenre = "all";
let activePage = "home";

const audio = $("audioElement");
const backgroundMusic = $("backgroundMusic");

function getSaved(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : JSON.parse(value);
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn("Không thể lưu dữ liệu:", error);
  }
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);
}

function empty(label) {
  return `<div class="empty">${label}</div>`;
}

function applySettings() {
  document.body.classList.toggle(
    "light",
    getSaved("vt-theme", "dark") === "light"
  );

  document.documentElement.style.setProperty(
    "--reader-size",
    getSaved("vt-font", 16) + "px"
  );

  document.body.classList.toggle("reduce-motion", getSaved("vt-motion", false));
  document.body.classList.toggle("high-contrast", getSaved("vt-contrast", false));
  document.body.classList.toggle("large-ui", getSaved("vt-large-ui", false));
  document.body.classList.toggle("underline-links", getSaved("vt-underline", false));
}

function storyCard(story) {
  return `
    <article class="story-card" data-story="${escapeHTML(story.id)}">
      <div class="cover">
        ${
          story.cover
            ? `<img src="${escapeHTML(story.cover)}" alt="" style="width:100%;height:100%;object-fit:cover">`
            : "♫"
        }
      </div>
      <div class="card-info">
        <h3>${escapeHTML(story.title)}</h3>
        <p>${escapeHTML(story.author || "Chưa cập nhật tác giả")}</p>
      </div>
    </article>
  `;
}

function renderHome() {
  const target = $("homeStories");

  if (target) {
    target.innerHTML = stories.length
      ? stories.map(storyCard).join("")
      : empty("Thư viện hiện chưa có truyện.<br>Vui lòng chờ Admin cập nhật.");
  }
}

function navigate(page) {
  activePage = page;
  const main = $("main");
  main.innerHTML = "";

  if (page === "home") {
    main.innerHTML = `
      <section class="hero">
        <p class="eyebrow">VTIZEN AUDIO</p>
        <h1>Thế giới truyện<br><span>qua từng thanh âm.</span></h1>
        <p>Khám phá câu chuyện của riêng bạn.</p>
        <button class="gold-btn" data-page="search">Khám phá thư viện</button>
      </section>

      <section class="section">
        <div class="section-head">
          <div>
            <p class="eyebrow">DISCOVER</p>
            <h2>Khám phá</h2>
          </div>
          <button class="text-btn" data-page="search">Xem tất cả →</button>
        </div>
        <div id="homeStories" class="story-grid"></div>
      </section>

      <section class="section">
        <div class="section-head"><h2>Thư viện của bạn</h2></div>
        <div class="quick-grid">
          <button data-page="favorite">♡<span>Yêu thích</span></button>
          <button data-page="history">◷<span>Lịch sử đọc</span></button>
          <button data-page="settings">⚙<span>Cài đặt</span></button>
        </div>
      </section>
    `;

    renderHome();

  } else if (["search", "hot", "new"].includes(page)) {
    main.innerHTML = $("searchTemplate").innerHTML;

    if (page === "hot") $("searchInput").placeholder = "Tìm truyện hot...";
    if (page === "new") $("searchInput").placeholder = "Tìm truyện mới...";

    renderSearch();

  } else if (["favorite", "history"].includes(page)) {
    main.innerHTML = `
      <section class="page">
        <button class="back-btn" data-page="home">← Trang chủ</button>
        <p class="eyebrow">YOUR LIBRARY</p>
        <h1>${page === "favorite" ? "Truyện yêu thích" : "Lịch sử đọc"}</h1>
        <div id="personalStories" class="story-grid"></div>
      </section>
    `;

    const ids = page === "favorite"
      ? [...favorites]
      : [...history].reverse();

    const list = stories.filter(s => ids.includes(String(s.id)));

    $("personalStories").innerHTML = list.length
      ? list.map(storyCard).join("")
      : empty("Chưa có dữ liệu.");

  } else if (page === "settings") {
    main.innerHTML = $("settingsTemplate").innerHTML;

  } else if (page === "account") {
    main.innerHTML = $("accountTemplate").innerHTML;
    renderAccount();

  } else if (page === "about") {
    main.innerHTML = `
      <section class="page">
        <button class="back-btn" data-page="home">← Trang chủ</button>
        <p class="eyebrow">ABOUT US</p>
        <h1>VTizen Audio</h1>
        <p class="story-description">
          Không gian khám phá và thưởng thức truyện bằng âm thanh.
        </p>
        <p class="account-note">Phiên bản giao diện thử nghiệm.</p>
      </section>
    `;
  }

  window.scrollTo({
    top: 0,
    behavior: getSaved("vt-motion", false) ? "auto" : "smooth"
  });
}

function renderSearch() {
  const input = $("searchInput");
  const results = $("searchResults");

  if (!input || !results) return;

  const q = input.value.trim().toLowerCase();

  let list = stories.filter(s => {
    const matchText = [s.title, s.author, s.genre]
      .join(" ")
      .toLowerCase()
      .includes(q);

    return matchText &&
      (selectedGenre === "all" || s.genre === selectedGenre);
  });

  const sort = $("sortSelect")?.value || "default";

  if (sort === "new") {
    list = [...list].reverse();
  }

  if (sort === "favorite") {
    list.sort((a, b) =>
      (favorites.has(String(b.id)) ? 1 : 0) -
      (favorites.has(String(a.id)) ? 1 : 0)
    );
  }

  if (sort === "updated") {
    list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }

  results.innerHTML = list.length
    ? list.map(storyCard).join("")
    : empty("Không tìm thấy truyện phù hợp.");
}

function openStory(id) {
  const story = stories.find(s => String(s.id) === String(id));
  if (!story) return;

  currentStory = story;
  currentChapter = 0;

  history.push(String(id));
  save("vt-history", history);

  navigate("detail");
  $("main").innerHTML = $("detailTemplate").innerHTML;

  $("storyInfo").innerHTML = `
    <div class="story-cover-large">
      ${
        story.cover
          ? `<img src="${escapeHTML(story.cover)}" alt="" style="max-width:100%;max-height:260px;object-fit:contain">`
          : "♫"
      }
    </div>

    <p class="eyebrow">${escapeHTML(story.genre || "TRUYỆN")}</p>
    <h1>${escapeHTML(story.title)}</h1>
    <p>Tác giả: ${escapeHTML(story.author || "Chưa cập nhật")}</p>
    <p class="story-description">${escapeHTML(story.description || "Chưa có mô tả.")}</p>

    <button class="gold-btn" id="favoriteBtn">
      ${favorites.has(String(id)) ? "♥ Đã yêu thích" : "♡ Yêu thích"}
    </button>
  `;

  $("favoriteBtn").onclick = () => {
    const key = String(id);

    if (favorites.has(key)) {
      favorites.delete(key);
    } else {
      favorites.add(key);
    }

    save("vt-favorites", [...favorites]);

    $("favoriteBtn").textContent =
      favorites.has(key) ? "♥ Đã yêu thích" : "♡ Yêu thích";
  };

  renderChapters();
  renderComments();
  setupPlayer();
}

function renderChapters() {
  const chapters = currentStory?.chapters || [];

  $("chapterList").innerHTML = chapters.length
    ? chapters.map((c, i) => `
        <button class="chapter ${i === currentChapter ? "active" : ""}" data-chapter="${i}">
          Chương ${i + 1}: ${escapeHTML(c.title || "Chưa đặt tên")}
          ${c.src ? "" : " · Chưa có Audio"}
        </button>
      `).join("")
    : empty("Truyện chưa có chương Audio.");

  $("audioTitle").textContent =
    chapters[currentChapter]?.title || "Chưa có chương";

  $("audioStatus").textContent =
    chapters[currentChapter]?.src
      ? "Sẵn sàng phát"
      : "Chưa có file âm thanh";
}

function setupPlayer() {
  const chapter = currentStory?.chapters?.[currentChapter];

  audio.pause();
  audio.removeAttribute("src");
  audio.load();

  $("playAudio").textContent = "▶";
  $("progress").value = 0;
  $("currentTime").textContent = "00:00";
  $("duration").textContent = "00:00";

  audio.volume = getSaved("vt-volume", 70) / 100;
  audio.playbackRate = getSaved("vt-speed", 1);

  $("audioVolume").value = getSaved("vt-volume", 70);
  $("speedSelect").value = String(getSaved("vt-speed", 1));
  $("autoNext").checked = getSaved("vt-autonext", true);

  if (chapter?.src) {
    audio.src = chapter.src;
    audio.load();
  }
}

function playChapter(index) {
  const chapters = currentStory?.chapters || [];

  if (index < 0 || index >= chapters.length) return;

  currentChapter = index;
  renderChapters();
  setupPlayer();

  if (chapters[index]?.src) {
    audio.play()
      .then(() => $("playAudio").textContent = "Ⅱ")
      .catch(() => $("audioStatus").textContent = "Không thể phát Audio");
  }
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return "00:00";

  return String(Math.floor(seconds / 60)).padStart(2, "0") +
    ":" +
    String(Math.floor(seconds % 60)).padStart(2, "0");
}

function renderComments() {
  const list = comments[currentStory.id] || [];

  $("commentList").innerHTML = list.length
    ? list.map(c => `
        <div class="comment">
          <strong>Người dùng</strong>
          <p>${escapeHTML(c)}</p>
        </div>
      `).join("")
    : empty("Chưa có bình luận.");
}

function showSetting(key) {
  const area = $("settingDetail");

  const templates = {
    appearance: `
      <h2>Giao diện</h2>
      <p>Chọn giao diện phù hợp.</p>
      <button data-theme="dark">Tối</button>
      <button data-theme="light">Sáng</button>
    `,

    reading: `
      <h2>Trải nghiệm đọc</h2>
      <label>
        Cỡ chữ:
        <span id="fontValue">${getSaved("vt-font", 16)}px</span>
        <input id="fontRange" type="range" min="13" max="25" value="${getSaved("vt-font", 16)}">
      </label>
      <p>Điều chỉnh cỡ chữ nội dung đọc truyện.</p>
    `,

    audio: `
      <h2>Audio và nhạc nền</h2>

      <label>
        Âm lượng mặc định
        <input id="defaultVolume" type="range" min="0" max="100" value="${getSaved("vt-volume", 70)}">
      </label>

      <label>
        Tốc độ mặc định
        <select id="defaultSpeed">
          <option>0.75</option>
          <option value="1">1</option>
          <option>1.25</option>
          <option>1.5</option>
          <option>2</option>
        </select>
      </label>

      <label class="toggle-row">
        <input id="autoPlayNext" type="checkbox" ${getSaved("vt-autonext", true) ? "checked" : ""}>
        Tự chuyển chương
      </label>

      <hr>
      <h3>Nhạc nền</h3>

      <label class="toggle-row">
        <input id="musicEnabled" type="checkbox" ${getSaved("vt-music-enabled", false) ? "checked" : ""}>
        Bật nhạc nền
      </label>

      <label>
        Đường dẫn tệp nhạc
        <input id="musicUrl" class="field" placeholder="Dán URL tệp audio" value="${escapeHTML(getSaved("vt-music-url", ""))}">
      </label>

      <label>
        Âm lượng nhạc nền
        <input id="musicVolume" type="range" min="0" max="100" value="${getSaved("vt-music-volume", 25)}">
      </label>

      <button id="musicToggle">Phát / Tạm dừng nhạc nền</button>
      <p>Chỉ phát nhạc khi bạn đã cung cấp URL tệp âm thanh hợp lệ.</p>
    `,

    accessibility: `
      <h2>Trợ năng</h2>

      <label class="toggle-row">
        <input id="motionToggle" type="checkbox" ${getSaved("vt-motion", false) ? "checked" : ""}>
        Giảm hiệu ứng chuyển động
      </label>

      <label class="toggle-row">
        <input id="contrastToggle" type="checkbox" ${getSaved("vt-contrast", false) ? "checked" : ""}>
        Tăng tương phản
      </label>

      <label class="toggle-row">
        <input id="largeUiToggle" type="checkbox" ${getSaved("vt-large-ui", false) ? "checked" : ""}>
        Giao diện chữ lớn
      </label>

      <label class="toggle-row">
        <input id="underlineToggle" type="checkbox" ${getSaved("vt-underline", false) ? "checked" : ""}>
        Gạch chân nút và liên kết
      </label>
    `,

    data: `
      <h2>Lịch sử và dữ liệu</h2>
      <p>Dữ liệu được lưu trên trình duyệt hiện tại.</p>
      <button id="clearHistory">Xóa lịch sử đọc</button>
      <button id="clearFavorites">Xóa yêu thích</button>
      <button id="clearComments">Xóa bình luận</button>
    `,

    about: `
      <h2>Thông tin ứng dụng</h2>
      <p>VTizen Audio</p>
      <p>Phiên bản giao diện: 1.1</p>
      <p>Nền tảng nghe và khám phá truyện Audio.</p>
    `
  };

  area.innerHTML = `<div class="setting-detail">${templates[key] || ""}</div>`;

  area.scrollIntoView({
    behavior: "smooth",
    block: "nearest"
  });

  area.querySelectorAll("[data-theme]").forEach(btn => {
    btn.classList.toggle(
      "selected",
      getSaved("vt-theme", "dark") === btn.dataset.theme
    );

    btn.onclick = () => {
      save("vt-theme", btn.dataset.theme);
      applySettings();
      showSetting(key);
    };
  });

  const bindRange = (id, storage, after) => {
    const el = $(id);

    if (el) {
      el.oninput = () => {
        save(storage, Number(el.value));
        if (after) after(el.value);
      };
    }
  };

  bindRange("fontRange", "vt-font", v => {
    $("fontValue").textContent = v + "px";
    applySettings();
  });

  bindRange("defaultVolume", "vt-volume");

  bindRange("musicVolume", "vt-music-volume", v => {
    backgroundMusic.volume = Number(v) / 100;
  });

  const speed = $("defaultSpeed");

  if (speed) {
    speed.value = String(getSaved("vt-speed", 1));
    speed.onchange = () => save("vt-speed", Number(speed.value));
  }

  const bindCheck = (id, key, after) => {
    const el = $(id);

    if (el) {
      el.onchange = () => {
        save(key, el.checked);
        applySettings();
        if (after) after(el.checked);
      };
    }
  };

  bindCheck("autoPlayNext", "vt-autonext");
  bindCheck("motionToggle", "vt-motion");
  bindCheck("contrastToggle", "vt-contrast");
  bindCheck("largeUiToggle", "vt-large-ui");
  bindCheck("underlineToggle", "vt-underline");

  const url = $("musicUrl");

  if (url) {
    url.onchange = () => {
      save("vt-music-url", url.value.trim());
      backgroundMusic.src = url.value.trim();
    };
  }

  const enabled = $("musicEnabled");

  if (enabled) {
    enabled.onchange = () => {
      save("vt-music-enabled", enabled.checked);

      if (enabled.checked) {
        startBackgroundMusic();
      } else {
        backgroundMusic.pause();
      }
    };
  }

  if ($("musicToggle")) {
    $("musicToggle").onclick = () =>
      backgroundMusic.paused
        ? startBackgroundMusic()
        : backgroundMusic.pause();
  }

  if ($("clearHistory")) {
    $("clearHistory").onclick = () => {
      history.length = 0;
      save("vt-history", []);
      alert("Đã xóa lịch sử.");
    };
  }

  if ($("clearFavorites")) {
    $("clearFavorites").onclick = () => {
      favorites.clear();
      save("vt-favorites", []);
      alert("Đã xóa yêu thích.");
    };
  }

  if ($("clearComments")) {
    $("clearComments").onclick = () => {
      Object.keys(comments).forEach(k => delete comments[k]);
      save("vt-comments", {});
      alert("Đã xóa bình luận.");
    };
  }
}

function startBackgroundMusic() {
  const url = getSaved("vt-music-url", "");

  if (!url) {
    alert("Hãy nhập URL tệp nhạc trong phần cài đặt Audio.");
    return;
  }

  if (backgroundMusic.src !== url) {
    backgroundMusic.src = url;
  }

  backgroundMusic.volume = getSaved("vt-music-volume", 25) / 100;

  backgroundMusic.play().catch(() =>
    alert("Trình duyệt chưa thể phát tệp nhạc này.")
  );
}

function renderAccount() {
  const panel = $("accountPanel");
  const user = getSaved("vt-user", null);

  if (user) {
    panel.innerHTML = `
      <h2>Xin chào, ${escapeHTML(user.name)}</h2>
      <p>Email: ${escapeHTML(user.email)}</p>
      <p class="account-note">
        Đây là hồ sơ lưu cục bộ trên thiết bị, chưa phải tài khoản trực tuyến.
      </p>
      <button id="logoutBtn">Đăng xuất</button>
    `;

    $("logoutBtn").onclick = () => {
      localStorage.removeItem("vt-user");
      renderAccount();
      updateAccountButton();
    };

  } else {
    panel.innerHTML = `
      <h2>Hồ sơ người dùng</h2>
      <p class="account-note">
        Tạo hồ sơ hiển thị trên thiết bị. Không nhập hoặc lưu mật khẩu tại phiên bản này.
      </p>
      <input id="accountName" class="field" placeholder="Tên hiển thị">
      <input id="accountEmail" class="field" type="email" placeholder="Email (không bắt buộc)">
      <div class="account-actions">
        <button id="saveAccount" class="gold-btn">Lưu hồ sơ</button>
      </div>
    `;

    $("saveAccount").onclick = () => {
      const name = $("accountName").value.trim();
      const email = $("accountEmail").value.trim();

      if (!name) {
        alert("Vui lòng nhập tên hiển thị.");
        return;
      }

      save("vt-user", { name, email });
      renderAccount();
      updateAccountButton();
    };
  }
}

function updateAccountButton() {
  const user = getSaved("vt-user", null);
  $("accountHeader").textContent = user ? user.name : "Tài khoản";
}

$("menuBtn").onclick = () => {
  $("drawer").classList.add("open");
  $("shade").classList.add("show");
};

function closeDrawer() {
  $("drawer").classList.remove("open");
  $("shade").classList.remove("show");
}

$("closeMenu").onclick = closeDrawer;
$("shade").onclick = closeDrawer;
$("searchBtn").onclick = () => navigate("search");

document.addEventListener("click", event => {
  const pageButton = event.target.closest("[data-page]");

  if (pageButton) {
    closeDrawer();
    navigate(pageButton.dataset.page);
    return;
  }

  const story = event.target.closest("[data-story]");

  if (story) {
    openStory(story.dataset.story);
    return;
  }

  const setting = event.target.closest("[data-setting]");

  if (setting) {
    showSetting(setting.dataset.setting);
    return;
  }

  const chapter = event.target.closest("[data-chapter]");

  if (chapter) {
    playChapter(Number(chapter.dataset.chapter));
    return;
  }

  const genre = event.target.closest("[data-genre]");

  if (genre) {
    selectedGenre = genre.dataset.genre;

    document.querySelectorAll("[data-genre]").forEach(b =>
      b.classList.toggle("active", b === genre)
    );

    renderSearch();
  }
});

document.addEventListener("input", event => {
  if (event.target.id === "searchInput") renderSearch();
});

document.addEventListener("change", event => {
  if (event.target.id === "sortSelect") renderSearch();
});

document.addEventListener("click", event => {
  if (event.target.id === "sendComment") {
    const text = $("commentInput").value.trim();

    if (!text || !currentStory) return;

    comments[currentStory.id] ||= [];
    comments[currentStory.id].push(text);

    save("vt-comments", comments);

    $("commentInput").value = "";
    renderComments();
  }
});

document.addEventListener("click", event => {
  if (event.target.id === "playAudio") {
    if (!audio.src) return;

    if (audio.paused) {
      audio.play().then(() =>
        $("playAudio").textContent = "Ⅱ"
      ).catch(() => {});
    } else {
      audio.pause();
      $("playAudio").textContent = "▶";
    }
  }

  if (event.target.id === "prevChapter") {
    playChapter(currentChapter - 1);
  }

  if (event.target.id === "nextChapter") {
    playChapter(currentChapter + 1);
  }
});

document.addEventListener("change", event => {
  if (event.target.id === "speedSelect") {
    audio.playbackRate = Number(event.target.value);
    save("vt-speed", Number(event.target.value));
  }

  if (event.target.id === "autoNext") {
    save("vt-autonext", event.target.checked);
  }
});

document.addEventListener("input", event => {
 
