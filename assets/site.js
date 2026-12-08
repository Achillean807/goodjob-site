(function () {
  'use strict';

  // ── Config ──
  var HOVER_DELAY = 1200;
  var LEAVE_DELAY = 300;
  var POPUP_DELAY = 600;
  var SLIDE_INTERVAL = 3000;

  // Category labels
  var CAT_LABELS = {
    business: '主題活動',
    party: '春酒尾牙',
    school: '學校活動',
    magic: '魔法學院',
    civil: '戶政改造'
  };

  // 章節式相簿：每個分類 = 一個章節（英文分類名／中文章名／敘事一句／完整作品頁）
  var CHAPTER_META = {
    business: { en: 'BUSINESS', name: '主題活動', lead: '把品牌的故事，變成一個走得進去的現場。', more: '/services/business-event/' },
    party:    { en: 'PARTY',    name: '春酒尾牙', lead: '一年一度的犒賞，值得一個被記住的舞台。', more: '/services/party-spring-banquet/' },
    school:   { en: 'SCHOOL',   name: '學校活動', lead: '畢業、迎新與校慶，把一段校園時光留在現場。', more: '/services/school-event/' },
    magic:    { en: 'MAGIC',    name: '魔法學院', lead: '讓活動長出一個世界觀，大人小孩都想留下來。', more: '/services/magic-academy/' },
    civil:    { en: 'CIVIL',    name: '戶政改造', lead: '把辦證的冷空間，變成想拍照打卡的場景。', more: '/services/civil-makeover/' }
  };

  // ── State ──
  var ytReady = false;
  var ytLoading = false;
  var player = null;
  var hoverTimer = null;
  var leaveTimer = null;
  var currentVideoId = null;
  var isMuted = true;
  var pendingVideoId = null;
  var articlesData = [];
  var articleMap = {};

  // Popup state
  var popupTimer = null;
  var popupHideImgTimer = null;
  var popupCard = null;
  var slideTimer = null;
  var slideIndex = 0;
  var slideImages = [];

  // ── DOM refs ──
  var heroBg, heroVideoLayer, heroMuteBtn, allCards;
  var popup, popupImg, popupImgNext, popupDots, popupTag, popupDesc, popupPlayBtn, popupLinkBtn, popupExpandBtn, popupMedia;
  var popupFullDesc, popupGallery;
  var detailModal, detailTag, detailTitle, detailDescription, detailLink, detailVideoToggle;
  var detailStageImage, detailStageVideo, detailThumbs, detailMediaStatus, detailMediaNote;
  var detailGalleryPrev, detailGalleryNext;
  var lightbox, lightboxImg, lightboxVideo, lightboxCounter;
  var lightboxImages = [];
  var lightboxIndex = 0;
  var lightboxTitle = '';
  var currentPopupArticle = null;
  var currentDetailArticle = null;
  var currentDetailMode = 'image';
  var currentDetailImageIndex = 0;
  var detailOpenedFromPage = false;
  var detailBodyOverflow = null; // 詳情開著時記下的 body overflow 原值；null＝沒上鎖
  var detailOpener = null; // 從頁面開詳情的卡片／按鈕；關窗後把焦點還給它
  var toast;

  // ══════════════════════════════════════════
  //  DATA FETCHING + RENDERING
  // ══════════════════════════════════════════

  function fetchArticles() {
    // Try API first, fall back to inline data
    return fetch('/api/articles')
      .then(function (r) { return r.json(); })
      .then(function (data) {
        articlesData = data.articles || [];
        buildArticleMap();
        return articlesData;
      })
      .catch(function () {
        // Fallback: try direct JSON file
        return fetch('/data/articles.json')
          .then(function (r) { return r.json(); })
          .then(function (data) {
            articlesData = data.articles || [];
            buildArticleMap();
            return articlesData;
          });
      });
  }

  function buildArticleMap() {
    articleMap = {};
    articlesData.forEach(function (a) {
      articleMap[a.id] = a;
    });
  }

  function getArticleUrl(article) {
    if (!article) return window.location.href;
    // 對外網址一律走語意化 slug（沒有 slug 才 fallback 回 id）。
    // 注意：站內 hash routing 的 #detail/{id} 仍然用 id，不受這裡影響。
    if (article.slug || article.id) return '/works/' + (article.slug || article.id);
    if (!article.linkUrl || article.linkUrl === '#') return window.location.href;
    if (/^https?:\/\//i.test(article.linkUrl)) return article.linkUrl;
    return window.location.origin + article.linkUrl;
  }

  function getAbsoluteArticleUrl(article) {
    var url = getArticleUrl(article);
    if (/^https?:\/\//i.test(url)) return url;
    return window.location.origin + url;
  }

  // ── Render Top 10 ──
  function renderTop10(articles) {
    var rail = document.querySelector('.top10-rail');
    if (!rail) return;
    rail.innerHTML = '';

    articles.forEach(function (a, i) {
      var card = document.createElement('article');
      card.className = 'top10-card';

      var rank = document.createElement('span');
      rank.className = 'top10-rank';
      rank.textContent = i + 1;

      var link = document.createElement('a');
      link.className = 'poster-card';
      link.href = getArticleUrl(a);
      link.setAttribute('data-article-id', a.id);
      link.setAttribute('data-hero-img', a.heroImage);
      if (a.videoId) {
        link.setAttribute('data-video', a.videoId);
        if (a.videoVertical) link.setAttribute('data-video-vertical', '');
      }

      var img = document.createElement('img');
      img.src = a.heroImage;
      img.alt = a.title;
      img.loading = 'lazy';

      var span = document.createElement('span');
      span.textContent = a.title;

      link.appendChild(img);
      link.appendChild(span);
      card.appendChild(rank);
      card.appendChild(link);
      rail.appendChild(card);
    });
  }

  // 換頁用原生 <a>（不再用 button＋JS 換頁）；呼叫端負責不把它巢狀在卡片 <a> 裡
  function buildAwardBadge(award) {
    var link = document.createElement('a');
    link.className = 'award-badge award-badge-' + (award.level || '').toLowerCase();
    link.textContent = (award.label || ((award.year || '') + ' ' + award.name + ' ' + award.level)).trim();
    // detailUrl 來自後台：只接受站內路徑或 https，擋 javascript: 之類的網址
    var url = award.detailUrl || '';
    link.href = /^(\/(?!\/)|https:\/\/)/.test(url) ? url : '/muse-2026.html';
    link.title = '查看獎項介紹頁';
    link.setAttribute('aria-label', link.textContent + '，點擊查看獎項介紹');
    return link;
  }

  // ── Render Category Chapter（章節式相簿：沉浸開場 + 章內拼貼陳列）──
  function renderChapter(category, articles, chapterNo) {
    var section = document.getElementById(category);
    if (!section) return false;
    section.innerHTML = '';
    // 該分類 0 篇：整個章節藏起來，不留空殼（回傳 false，章節編號不佔號）
    section.hidden = !articles.length;
    if (!articles.length) return false;

    var meta = CHAPTER_META[category] ||
      { en: (category || '').toUpperCase(), name: CAT_LABELS[category] || category, lead: '', more: '#' };

    // 依 sortOrder 排序；代表大圖優先取 featured（featuredOrder 最小），否則 sortOrder 最前
    var sorted = articles.slice().sort(function (a, b) { return (a.sortOrder || 0) - (b.sortOrder || 0); });
    var featured = sorted.filter(function (a) { return a.featured; })
      .sort(function (a, b) { return (a.featuredOrder || 0) - (b.featuredOrder || 0); });
    var hero = featured.length ? featured[0] : sorted[0];
    // 章內陳列 = 其餘作品（排除代表作），保留完整清單不截斷
    var rest = sorted.filter(function (a) { return a.id !== hero.id; });

    // ── 沉浸開場：滿寬大圖 + 左下漸層敘事 ──
    var open = document.createElement('a');
    open.className = 'chapter-open';
    open.href = getArticleUrl(hero);
    open.setAttribute('data-article-id', hero.id);
    // 沿用現有 #detail/{id} 機制開 detail modal（比照其他卡片設定 detailOpenedFromPage）
    open.addEventListener('click', function (e) {
      e.preventDefault();
      hidePopup();
      openDetailFromPage(hero.id, open);
    });

    var openImg = document.createElement('img');
    openImg.src = hero.heroImage;
    openImg.alt = hero.title || meta.name;
    openImg.loading = 'lazy';
    open.appendChild(openImg);

    var num = chapterNo < 10 ? '0' + chapterNo : '' + chapterNo;
    var cap = document.createElement('div');
    cap.className = 'chapter-open-cap';
    cap.innerHTML =
      '<div class="chapter-eyebrow"><span class="chapter-dot"></span>CHAPTER ' + num + ' · ' + meta.en + '</div>' +
      '<h2 class="chapter-title"></h2>' +
      '<p class="chapter-lead"></p>';
    cap.querySelector('.chapter-title').textContent = meta.name;
    cap.querySelector('.chapter-lead').textContent = meta.lead;
    open.appendChild(cap);
    section.appendChild(open);

    // ── 章內拼貼陳列（masonry columns，大小交錯）──
    if (rest.length) {
      var lineup = document.createElement('div');
      lineup.className = 'chapter-lineup';
      rest.forEach(function (a) {
        var link = document.createElement('a');
        link.className = 'chapter-card';
        link.href = getArticleUrl(a);
        link.setAttribute('data-article-id', a.id);
        link.setAttribute('data-hero-img', a.heroImage);
        if (a.videoId) {
          link.setAttribute('data-video', a.videoId);
          if (a.videoVertical) link.setAttribute('data-video-vertical', '');
        }

        var img = document.createElement('img');
        img.src = a.heroImage;
        img.alt = a.title;
        img.loading = 'lazy';

        var span = document.createElement('span');
        span.textContent = a.title;

        link.appendChild(img);
        link.appendChild(span);
        // 獎項徽章是另一個連結，不能巢狀在卡片 <a> 裡：用 .chapter-item 外框把兩個連結並排
        // （徽章放在卡片後面，Tab 順序與修前相同：先卡片、再徽章）
        if (a.awards && a.awards.length) {
          var item = document.createElement('div');
          item.className = 'chapter-item';
          item.appendChild(link);
          item.appendChild(buildAwardBadge(a.awards[0]));
          lineup.appendChild(item);
        } else {
          lineup.appendChild(link);
        }
      });
      section.appendChild(lineup);
    }

    // ── 章末 CTA：看完整 N 件 XX 作品 ──
    var more = document.createElement('a');
    more.className = 'chapter-more';
    more.href = meta.more;
    more.innerHTML = '<span class="chapter-dot"></span>';
    var anchorLabel = { business: '主題活動佈置', party: '春酒尾牙佈置' }[category] || meta.name;
    // 件數只算本分類：春酒章節會併入標題含「尾牙」的他類作品，但連到的服務頁只算 party（2026-11-02）
    var ownCount = articles.filter(function (a) { return a.category === category; }).length;
    more.appendChild(document.createTextNode('看完整 ' + ownCount + ' 件' + anchorLabel + '作品 →'));
    section.appendChild(more);
    return true;
  }

  function renderAll() {
    var featured = articlesData.filter(function (a) { return a.featured; })
      .sort(function (a, b) { return (a.featuredOrder || 0) - (b.featuredOrder || 0); });

    var business = articlesData.filter(function (a) { return a.category === 'business'; });
    var party = articlesData.filter(function (a) { return a.category === 'party' || /尾牙/.test(a.title || ''); });
    var school = articlesData.filter(function (a) { return a.category === 'school'; });
    var magic = articlesData.filter(function (a) { return a.category === 'magic'; });
    var civil = articlesData.filter(function (a) { return a.category === 'civil'; });

    renderTop10(featured);
    // 章節順序：business→party→school→magic→civil。編號只算有作品的章節，
    // 某分類 0 篇時後面的章節自動遞補，不會跳號（2026-11-02 新增 school）。
    var chapterNo = 0;
    [['business', business], ['party', party], ['school', school], ['magic', magic], ['civil', civil]]
      .forEach(function (c) {
        if (renderChapter(c[0], c[1], chapterNo + 1)) chapterNo++;
      });
  }

  // ══════════════════════════════════════════
  //  YOUTUBE API
  // ══════════════════════════════════════════

  function ensureYTApi() {
    if (ytReady || ytLoading) return;
    ytLoading = true;
    var tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(tag);
  }

  window.onYouTubeIframeAPIReady = function () {
    ytReady = true;
    ytLoading = false;
    createPlayer();
  };

  function createPlayer() {
    player = new YT.Player('hero-yt-player', {
      width: '100%',
      height: '100%',
      playerVars: {
        autoplay: 0, controls: 0, modestbranding: 1, rel: 0,
        showinfo: 0, mute: 1, loop: 1, playsinline: 1,
        enablejsapi: 1, origin: window.location.origin
      },
      events: {
        onReady: onPlayerReady,
        onStateChange: onPlayerStateChange,
        onError: onPlayerError
      }
    });
  }

  function onPlayerReady() {
    if (pendingVideoId) {
      playVideo(pendingVideoId);
      pendingVideoId = null;
    }
  }

  function onPlayerStateChange(event) {
    if (event.data === YT.PlayerState.PLAYING) {
      heroVideoLayer.classList.add('is-active');
    }
    if (event.data === YT.PlayerState.ENDED) {
      player.seekTo(0);
      player.playVideo();
    }
  }

  function onPlayerError() { stopVideoPreview(); }

  // ══════════════════════════════════════════
  //  HERO TRANSITIONS
  // ══════════════════════════════════════════

  function swapHeroImage(src) {
    if (!src || heroBg.getAttribute('src') === src) return;
    heroBg.classList.add('is-swapping');
    setTimeout(function () {
      heroBg.removeAttribute('srcset'); // 首屏 srcset 只服務第一張，換圖後改回單一 src
      heroBg.setAttribute('src', src);
      heroBg.onload = function () { heroBg.classList.remove('is-swapping'); };
      setTimeout(function () { heroBg.classList.remove('is-swapping'); }, 400);
    }, 250);
  }

  function playVideo(videoId) {
    if (!player || !ytReady) { pendingVideoId = videoId; return; }
    if (currentVideoId === videoId) return;
    currentVideoId = videoId;
    player.loadVideoById({ videoId: videoId, startSeconds: 0 });
    if (isMuted) player.mute(); else player.unMute();
    if (heroMuteBtn) heroMuteBtn.hidden = false;
  }

  function stopVideoPreview() {
    heroVideoLayer.classList.remove('is-active');
    heroVideoLayer.classList.remove('is-vertical');
    var wasPlaying = currentVideoId;
    currentVideoId = null;
    pendingVideoId = null;
    if (heroMuteBtn) heroMuteBtn.hidden = true;
    if (wasPlaying) {
      setTimeout(function () {
        if (!currentVideoId && player && ytReady) {
          try { player.stopVideo(); } catch (e) {}
        }
      }, 650);
    }
  }

  // ══════════════════════════════════════════
  //  CARD HOVER → HERO
  // ══════════════════════════════════════════

  function onCardEnter(card) {
    clearTimeout(leaveTimer);
    clearTimeout(hoverTimer);

    var heroImg = card.getAttribute('data-hero-img');
    var videoId = card.getAttribute('data-video');

    swapHeroImage(heroImg);

    allCards.forEach(function (c) { c.classList.remove('is-previewing'); });
    card.classList.add('is-previewing');

    if (videoId) {
      var isVertical = card.hasAttribute('data-video-vertical');
      heroVideoLayer.classList.toggle('is-vertical', isVertical);
      ensureYTApi();
      hoverTimer = setTimeout(function () { playVideo(videoId); }, HOVER_DELAY);
    } else {
      stopVideoPreview();
    }

    // Popup
    showPopupForCard(card);
  }

  function onCardLeave(card) {
    clearTimeout(hoverTimer);
    leaveTimer = setTimeout(function () {
      stopVideoPreview();
      allCards.forEach(function (c) { c.classList.remove('is-previewing'); });
    }, LEAVE_DELAY);

    // Popup: delay hide, cancel if mouse enters popup
    scheduleHidePopup();
  }

  // ══════════════════════════════════════════
  //  POPUP
  // ══════════════════════════════════════════

  function getArticleForCard(card) {
    var id = card.getAttribute('data-article-id');
    return id ? articleMap[id] : null;
  }

  function showPopupForCard(card) {
    clearTimeout(popupTimer);
    if (window.innerWidth <= 980) return;

    popupTimer = setTimeout(function () {
      var article = getArticleForCard(card);
      if (!article) return;

      popupCard = card;
      fillPopup(article);
      positionPopup(card);

      popup.hidden = false;
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          popup.classList.add('is-visible');
        });
      });

      // Start slideshow if no video
      if (!article.videoId && article.images && article.images.length > 1) {
        startSlideshow(article.images);
      }
    }, POPUP_DELAY);
  }

  function clearPopupVideo() {
    if (popupHideImgTimer) {
      clearTimeout(popupHideImgTimer);
      popupHideImgTimer = null;
    }
    var old = popupMedia.querySelector('.popup-yt-iframe');
    if (old) old.remove();
  }

  function fillPopup(article) {
    // Stop previous slideshow & video
    stopSlideshow();
    clearPopupVideo();

    // Image
    popupImg.src = article.heroImage;
    popupImg.alt = article.title;
    popupImg.classList.remove('is-hidden');
    popupImgNext.classList.add('is-hidden');

    // Video: embed autoplay iframe inside popup
    if (article.videoId) {
      var iframe = document.createElement('iframe');
      iframe.className = 'popup-yt-iframe';
      iframe.allow = 'autoplay; encrypted-media';
      iframe.setAttribute('allowfullscreen', '');
      iframe.src = 'https://www.youtube.com/embed/' + article.videoId +
        '?autoplay=1&mute=1&controls=0&modestbranding=1&rel=0&showinfo=0&loop=1' +
        '&playlist=' + article.videoId + '&playsinline=1';
      popupMedia.appendChild(iframe);
      // Hide image once video loads
      iframe.style.opacity = '0';
      iframe.style.transition = 'opacity .35s ease';
      iframe.onload = function () {
        popupHideImgTimer = setTimeout(function () {
          iframe.style.opacity = '1';
        }, 900);
      };
      // 保底：onload 若未觸發（慢網/封鎖），2.5 秒後仍淡入，避免影片永久隱形
      setTimeout(function () { iframe.style.opacity = '1'; }, 2500);
      popupDots.style.display = 'none';
    }

    // Tag
    popupTag.textContent = CAT_LABELS[article.category] || article.category;

    // Description (short, 2-line clamp)
    popupDesc.textContent = article.description || '';

    // Store current article for buttons
    currentPopupArticle = article;

    // Reset expand state
    popup.classList.remove('is-expanded');

    // Fill expand section
    popupFullDesc.textContent = article.description || '';
    popupGallery.innerHTML = '';
    if (article.images && article.images.length > 0) {
      article.images.forEach(function (src, i) {
        var img = document.createElement('img');
        img.src = src;
        img.alt = article.title + ' ' + (i + 1);
        img.loading = 'lazy';
        img.onclick = function () { openLightbox(article.images, i, article.title); };
        popupGallery.appendChild(img);
      });
    }

    // ▶ Play button: open larger detail modal with video/gallery/description
    popupPlayBtn.onclick = function (e) {
      e.preventDefault();
      e.stopPropagation();
      openDetailFromPage(article.id, popupCard); // 預覽框開窗後會收起，焦點還給被預覽的卡片
    };

    // 🔗 Copy link — links to 作品詳情 modal via hash
    popupLinkBtn.onclick = function (e) {
      e.preventDefault();
      e.stopPropagation();
      var url = getAbsoluteArticleUrl(article);
      navigator.clipboard.writeText(url).then(function () {
        showToast('已複製連結');
      });
    };

    // Dots (slideshow indicator for no-video cards)
    if (article.images && article.images.length > 1 && !article.videoId) {
      popupDots.innerHTML = '';
      article.images.forEach(function (_, i) {
        var dot = document.createElement('span');
        if (i === 0) dot.className = 'is-active';
        popupDots.appendChild(dot);
      });
      popupDots.style.display = '';
    } else {
      popupDots.style.display = 'none';
    }
  }

  function positionPopup(card) {
    var rect = card.getBoundingClientRect();
    var pw = 350;

    // Center horizontally on card
    var left = rect.left + (rect.width - pw) / 2;
    // Center vertically on card (popup image area aligns with card)
    var top = rect.top + (rect.height / 2) - (pw * 9 / 32); // align media center with card center

    // Boundary corrections
    left = Math.max(8, Math.min(left, window.innerWidth - pw - 8));
    top = Math.max(8, top);
    // Don't overflow bottom
    if (top + 400 > window.innerHeight) {
      top = window.innerHeight - 420;
    }

    popup.style.transformOrigin = 'center center';
    popup.style.left = left + 'px';
    popup.style.top = top + 'px';
  }

  function hidePopup() {
    clearTimeout(popupTimer);
    stopSlideshow();
    clearPopupVideo();
    popup.classList.remove('is-visible');
    popupCard = null;
    setTimeout(function () {
      if (!popup.classList.contains('is-visible')) {
        popup.hidden = true;
      }
    }, 220);
  }

  function scheduleHidePopup() {
    clearTimeout(popupTimer);
    popupTimer = setTimeout(function () {
      hidePopup();
    }, 300);
  }

  // ── Slideshow ──
  function startSlideshow(images) {
    slideImages = images;
    slideIndex = 0;
    slideTimer = setInterval(function () {
      slideIndex = (slideIndex + 1) % slideImages.length;
      crossfadeImage(slideImages[slideIndex], slideIndex);
    }, SLIDE_INTERVAL);
  }

  function crossfadeImage(src, idx) {
    var altText = currentPopupArticle ? currentPopupArticle.title : '';
    popupImgNext.src = src;
    popupImgNext.alt = altText;
    popupImgNext.classList.remove('is-hidden');
    popupImg.classList.add('is-hidden');

    // After transition, swap roles
    setTimeout(function () {
      popupImg.src = src;
      popupImg.alt = altText;
      popupImg.classList.remove('is-hidden');
      popupImgNext.classList.add('is-hidden');
    }, 650);

    // Update dots
    var dots = popupDots.querySelectorAll('span');
    dots.forEach(function (d, i) {
      d.classList.toggle('is-active', i === idx);
    });
  }

  function stopSlideshow() {
    clearInterval(slideTimer);
    slideTimer = null;
  }

  // ── Detail Modal ──

  // 頁面上的卡片／按鈕開詳情：push 一筆 #detail/ 歷史（關窗時 history.back() 退掉），並記下開窗元素。
  // WebKit（iPhone／LINE）點連結不會取得焦點，原生 dialog 關窗時還不回卡片，所以自己記。
  function openDetailFromPage(id, opener) {
    detailOpenedFromPage = true;
    detailOpener = opener || null;
    window.location.hash = 'detail/' + id;
  }

  // 影片框換 src 一律換一個新的 iframe 節點：重設既有 iframe 的 src 會在瀏覽器歷史多一筆，
  // 關窗時 history.back() 只退掉 iframe 那筆，#detail/ 清不掉、同一張卡再點也打不開（WebKit 每次都會）。
  // 新節點插入時的第一次載入不會產生歷史紀錄；src 沒變就不動。
  function setStageVideoSrc(src) {
    if ((detailStageVideo.getAttribute('src') || '') === src) return;
    var fresh = detailStageVideo.cloneNode(false);
    fresh.setAttribute('src', src);
    detailStageVideo.replaceWith(fresh);
    detailStageVideo = fresh;
  }

  function setDetailMedia(mode, imageIndex) {
    var images;

    if (!currentDetailArticle) return;
    if (typeof imageIndex === 'number') currentDetailImageIndex = imageIndex;

    images = currentDetailArticle.images && currentDetailArticle.images.length
      ? currentDetailArticle.images
      : [currentDetailArticle.heroImage];

    currentDetailMode = mode;

    if (mode === 'video' && currentDetailArticle.videoId) {
      detailStageImage.hidden = true;
      setStageVideoSrc('https://www.youtube.com/embed/' + currentDetailArticle.videoId +
        '?autoplay=1&mute=1&rel=0&modestbranding=1&playsinline=1');
      detailStageVideo.hidden = false;
      detailMediaStatus.textContent = '正在播放影片';
    } else {
      currentDetailImageIndex = Math.max(0, Math.min(currentDetailImageIndex, images.length - 1));
      detailStageVideo.hidden = true;
      setStageVideoSrc('');
      detailStageImage.hidden = false;
      detailStageImage.src = images[currentDetailImageIndex];
      detailStageImage.alt = currentDetailArticle.title + ' ' + (currentDetailImageIndex + 1);
      detailMediaStatus.textContent = '精彩花絮 ' + (currentDetailImageIndex + 1) + ' / ' + images.length;
    }

    Array.from(detailThumbs.querySelectorAll('.detail-thumb')).forEach(function (btn, idx) {
      btn.classList.toggle('is-active', currentDetailMode === 'image' && idx === currentDetailImageIndex);
    });

    if (detailVideoToggle) {
      detailVideoToggle.hidden = !currentDetailArticle.videoId || currentDetailMode === 'video';
      detailVideoToggle.disabled = currentDetailMode === 'video';
      detailVideoToggle.textContent = currentDetailMode === 'video' ? '正在播放影片' : '▶ 播放影片';
    }

    updateDetailGalleryArrows();
  }

  function updateDetailGalleryArrows() {
    if (!detailGalleryPrev || !detailGalleryNext || !currentDetailArticle) return;
    var images = currentDetailArticle.images || [];
    // 停用前先記下焦點：Chrome 停用按鈕當下就把焦點丟到 body
    var focused = document.activeElement;
    detailGalleryPrev.disabled = currentDetailImageIndex <= 0;
    detailGalleryNext.disabled = currentDetailImageIndex >= images.length - 1;
    // 有焦點的箭頭被停用時，焦點改移到另一顆箭頭（carousel 指南）
    if (detailGalleryPrev.disabled && focused === detailGalleryPrev) detailGalleryNext.focus();
    if (detailGalleryNext.disabled && focused === detailGalleryNext) detailGalleryPrev.focus();
  }

  function scrollThumbIntoView(index) {
    if (!detailThumbs) return;
    var thumb = detailThumbs.children[index];
    if (thumb) thumb.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }

  function renderDetailThumbs(article) {
    detailThumbs.innerHTML = '';

    if (!article.images || !article.images.length) return;

    article.images.forEach(function (src, i) {
      var btn = document.createElement('button');
      var img = document.createElement('img');

      btn.className = 'detail-thumb';
      btn.type = 'button';
      btn.onclick = function () { setDetailMedia('image', i); };

      img.src = src;
      img.alt = article.title + ' ' + (i + 1);
      img.loading = 'lazy';

      btn.appendChild(img);
      detailThumbs.appendChild(btn);
    });

    detailThumbs.scrollLeft = 0;
  }

  // 指南 prevent-page-scroll-under-modal-dialog：overscroll-behavior 用在不會捲動的容器上，
  // 只有 Chrome／Edge 144+、Firefox 150+ 支援，而且無法用 @supports 偵測（指南 Fallback Strategies），
  // 所以看 UA 版本。iOS／iPadOS 上所有瀏覽器（含 LINE、Chrome iOS）都是 WebKit，一律當不支援。
  // 判斷不出來也當不支援，保留 body 鎖，確保 iPhone 與 LINE 不退步。
  function needsBodyScrollLock() {
    var ua = navigator.userAgent;
    if (/iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return true;
    var chromium = ua.match(/(?:Chrome|Chromium|Edg)\/(\d+)/);
    if (chromium) return Number(chromium[1]) < 144;
    var firefox = ua.match(/Firefox\/(\d+)/);
    if (firefox) return Number(firefox[1]) < 150;
    return true;
  }

  function openDetailModal(article) {
    if (!article || !detailModal) return;

    currentDetailArticle = article;
    currentDetailImageIndex = 0;

    detailTag.textContent = CAT_LABELS[article.category] || article.category;
    detailTitle.textContent = article.title || '';
    detailDescription.textContent = article.description || '';
    if (detailLink) detailLink.style.display = 'none';
    detailMediaNote.textContent = (article.images ? article.images.length : 0) + ' 張相片' +
      (article.videoId ? ' / 含影片介紹' : '');
    renderDetailThumbs(article);
    if (detailVideoToggle) {
      detailVideoToggle.hidden = !article.videoId;
      detailVideoToggle.disabled = false;
      detailVideoToggle.textContent = '▶ 播放影片';
    }
    setDetailMedia(article.videoId ? 'video' : 'image', 0);

    // 原生 modal：瀏覽器負責焦點移入／鎖在框內／關閉後還給原卡片、背景 inert、Esc
    if (!detailModal.open) {
      // 只在「關→開」上鎖一次；已開著再換作品不重記原值，避免關窗還原成 hidden
      if (needsBodyScrollLock()) {
        detailBodyOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
      }
      detailModal.showModal();
    }
    // Must update arrows AFTER modal is visible (hidden elements have 0 dimensions)
    requestAnimationFrame(updateDetailGalleryArrows);
    hidePopup();
    stopVideoPreview();
  }

  function closeDetailModal() {
    if (detailModal && detailModal.open) detailModal.close();
  }

  // 關閉按鈕、背景、Esc、返回鍵都走 close 事件收尾（可重入：已清過 hash 就不再動 history）
  function onDetailModalClose() {
    if (detailBodyOverflow !== null) {
      document.body.style.overflow = detailBodyOverflow;
      detailBodyOverflow = null;
    }
    setStageVideoSrc('');
    currentDetailArticle = null;
    currentDetailMode = 'image';
    if (/^#detail\//.test(window.location.hash)) {
      if (detailOpenedFromPage) {
        history.back();
      } else {
        history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    }
    // 旗標用一次就清：之後的深連結／上一頁、下一頁開的詳情，關窗改用 replaceState 清 hash
    detailOpenedFromPage = false;
    if (detailOpener && detailOpener.isConnected) detailOpener.focus({ preventScroll: true });
    detailOpener = null;
  }

  function requestCloseDetailModal() {
    closeDetailModal();
  }

  // ══════════════════════════════════════════
  //  LIGHTBOX
  // ══════════════════════════════════════════

  function openLightbox(images, startIndex, title) {
    lightboxImages = images;
    lightboxIndex = startIndex || 0;
    lightboxTitle = title || '';
    lightboxVideo.hidden = true;
    lightboxVideo.src = '';
    lightboxImg.hidden = false;
    lightboxImg.src = lightboxImages[lightboxIndex];
    lightboxImg.alt = lightboxTitle + ' ' + (lightboxIndex + 1);
    updateLightboxCounter();
    lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function openLightboxVideo(videoId) {
    lightboxImages = [];
    lightboxImg.hidden = true;
    lightboxVideo.hidden = false;
    lightboxVideo.src = 'https://www.youtube.com/embed/' + videoId +
      '?autoplay=1&mute=0&rel=0&modestbranding=1';
    lightboxCounter.textContent = '';
    lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    lightbox.hidden = true;
    lightboxVideo.src = '';
    document.body.style.overflow = '';
  }

  function lightboxPrev() {
    if (lightboxImages.length === 0) return;
    lightboxIndex = (lightboxIndex - 1 + lightboxImages.length) % lightboxImages.length;
    lightboxImg.src = lightboxImages[lightboxIndex];
    lightboxImg.alt = lightboxTitle + ' ' + (lightboxIndex + 1);
    updateLightboxCounter();
  }

  function lightboxNext() {
    if (lightboxImages.length === 0) return;
    lightboxIndex = (lightboxIndex + 1) % lightboxImages.length;
    lightboxImg.src = lightboxImages[lightboxIndex];
    lightboxImg.alt = lightboxTitle + ' ' + (lightboxIndex + 1);
    updateLightboxCounter();
  }

  function updateLightboxCounter() {
    lightboxCounter.textContent = (lightboxIndex + 1) + ' / ' + lightboxImages.length;
  }

  // ══════════════════════════════════════════
  //  EXPAND TOGGLE
  // ══════════════════════════════════════════

  function toggleExpand() {
    popup.classList.toggle('is-expanded');
  }

  // ── Toast ──
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add('is-visible');
    setTimeout(function () {
      toast.classList.remove('is-visible');
    }, 2000);
  }

  // ══════════════════════════════════════════
  //  MOBILE TOUCH
  // ══════════════════════════════════════════

  function bindTouch() {
    var lastTapped = null;
    allCards.forEach(function (card) {
      card.addEventListener('click', function (e) {
        if (window.innerWidth > 980) return;
        e.preventDefault();
        if (lastTapped === card) {
          // Second tap: open detail modal
          lastTapped = null;
          var articleId = card.getAttribute('data-article-id');
          var article = articleMap[articleId];
          if (article) {
            openDetailFromPage(article.id, card);
          }
          return;
        }
        lastTapped = card;
        swapHeroImage(card.getAttribute('data-hero-img'));
        allCards.forEach(function (c) { c.classList.remove('is-previewing'); });
        card.classList.add('is-previewing');
        setTimeout(function () { lastTapped = null; }, 3000);
      });
    });
  }

  // ══════════════════════════════════════════
  //  MUTE TOGGLE
  // ══════════════════════════════════════════

  function bindMute() {
    if (!heroMuteBtn) return;
    heroMuteBtn.addEventListener('click', function () {
      if (!player) return;
      isMuted = !isMuted;
      if (isMuted) player.mute(); else player.unMute();
      heroMuteBtn.classList.toggle('is-muted', isMuted);
    });
  }

  // ══════════════════════════════════════════
  //  DRAG-TO-SCROLL
  // ══════════════════════════════════════════

  function bindDragScroll() {
    var rails = Array.from(document.querySelectorAll('.top10-rail'));
    rails.forEach(function (rail) {
      var isDown = false, startX, scrollLeft, hasDragged;

      rail.addEventListener('mousedown', function (e) {
        isDown = true;
        hasDragged = false;
        rail.style.cursor = 'grabbing';
        startX = e.pageX - rail.offsetLeft;
        scrollLeft = rail.scrollLeft;
      });

      rail.addEventListener('mouseleave', function () {
        isDown = false;
        rail.style.cursor = '';
      });

      rail.addEventListener('mouseup', function () {
        isDown = false;
        rail.style.cursor = '';
      });

      rail.addEventListener('mousemove', function (e) {
        if (!isDown) return;
        e.preventDefault();
        var x = e.pageX - rail.offsetLeft;
        var walk = (x - startX) * 1.5;
        if (Math.abs(walk) > 5) hasDragged = true;
        rail.scrollLeft = scrollLeft - walk;
      });

      // Prevent click on cards after drag
      rail.addEventListener('click', function (e) {
        if (hasDragged) {
          e.preventDefault();
          e.stopPropagation();
          hasDragged = false;
        }
      }, true);
    });
  }

  function updateShelfArrowState(rail, prevBtn, nextBtn) {
    if (!rail || !prevBtn || !nextBtn) return;
    prevBtn.disabled = rail.scrollLeft <= 4;
    nextBtn.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4;
  }

  function bindShelfArrows() {
    var rails = Array.from(document.querySelectorAll('.top10-rail'));

    rails.forEach(function (rail) {
      var head = rail.parentElement.querySelector('.section-head');
      var controls = head && head.querySelector('.shelf-arrows');
      var prevBtn, nextBtn, step;

      if (!head) return;

      if (!controls) {
        controls = document.createElement('div');
        controls.className = 'shelf-arrows';

        prevBtn = document.createElement('button');
        prevBtn.className = 'shelf-arrow shelf-arrow-prev';
        prevBtn.type = 'button';
        prevBtn.setAttribute('aria-label', '向左查看更多');
        prevBtn.innerHTML = '&#8249;';

        nextBtn = document.createElement('button');
        nextBtn.className = 'shelf-arrow shelf-arrow-next';
        nextBtn.type = 'button';
        nextBtn.setAttribute('aria-label', '向右查看更多');
        nextBtn.innerHTML = '&#8250;';

        controls.appendChild(prevBtn);
        controls.appendChild(nextBtn);
        head.appendChild(controls);

        prevBtn.addEventListener('click', function () {
          step = Math.max(rail.clientWidth * 0.85, 280);
          rail.scrollBy({ left: -step, behavior: 'smooth' });
        });

        nextBtn.addEventListener('click', function () {
          step = Math.max(rail.clientWidth * 0.85, 280);
          rail.scrollBy({ left: step, behavior: 'smooth' });
        });

        rail.addEventListener('scroll', function () {
          updateShelfArrowState(rail, prevBtn, nextBtn);
        });

        window.addEventListener('resize', function () {
          updateShelfArrowState(rail, prevBtn, nextBtn);
        });
      } else {
        prevBtn = controls.querySelector('.shelf-arrow-prev');
        nextBtn = controls.querySelector('.shelf-arrow-next');
      }

      updateShelfArrowState(rail, prevBtn, nextBtn);
    });
  }

  // ══════════════════════════════════════════
  //  CASE COUNT
  // ══════════════════════════════════════════

  function updateCaseCount() {
    var el = document.getElementById('case-count');
    if (!el) return;
    el.textContent = articlesData.length + ' 件作品';
  }

  // ══════════════════════════════════════════
  //  EVENT BINDING (works on dynamic cards)
  // ══════════════════════════════════════════

  function rebindCardEvents() {
    allCards = Array.from(document.querySelectorAll('.poster-card, .landscape-card, .chapter-card'));

    allCards.forEach(function (card) {
      // 有獎項徽章的卡片包在 .chapter-item 裡：hover 綁外框，滑到徽章上預覽不中斷（同修前徽章在卡片內）
      var hoverTarget = card.closest('.chapter-item') || card;
      hoverTarget.addEventListener('mouseenter', function () { onCardEnter(card); });
      hoverTarget.addEventListener('mouseleave', function () { onCardLeave(card); });
      card.addEventListener('click', function (e) {
        e.preventDefault();
        var articleId = card.getAttribute('data-article-id');
        var article = articleMap[articleId];
        if (article) {
          hidePopup();
          openDetailFromPage(article.id, card);
        }
      });
    });

    bindTouch();
    bindDragScroll();
    bindShelfArrows();
    updateCaseCount();
  }

  // ══════════════════════════════════════════
  //  INIT
  // ══════════════════════════════════════════

  document.addEventListener('DOMContentLoaded', function () {
    // Phase 1.5: mark JS-hydrated so the SSR featured block can hide via CSS.
    document.body.classList.add('js-ready');
    heroBg = document.querySelector('.hero-bg');
    heroVideoLayer = document.getElementById('hero-video-layer');
    heroMuteBtn = document.getElementById('hero-mute-toggle');
    popup = document.getElementById('card-popup');
    popupMedia = popup.querySelector('.card-popup-media');
    popupImg = popup.querySelector('.card-popup-img');
    popupImgNext = popup.querySelector('.card-popup-img-next');
    popupDots = popup.querySelector('.card-popup-dots');
    popupTag = popup.querySelector('.popup-tag');
    popupDesc = popup.querySelector('.card-popup-desc');
    popupPlayBtn = popup.querySelector('.popup-btn-play');
    popupLinkBtn = popup.querySelector('.popup-btn-link');
    popupExpandBtn = popup.querySelector('.popup-btn-expand');
    popupFullDesc = popup.querySelector('.card-popup-full-desc');
    popupGallery = popup.querySelector('.card-popup-gallery');
    toast = document.getElementById('toast');

    detailModal = document.getElementById('detail-modal');
    detailTag = document.getElementById('detail-tag');
    detailTitle = document.getElementById('detail-title');
    detailDescription = document.getElementById('detail-description');
    detailLink = document.getElementById('detail-link');
    detailVideoToggle = document.getElementById('detail-video-toggle');
    detailStageImage = document.getElementById('detail-stage-image');
    detailStageVideo = document.getElementById('detail-stage-video');
    detailThumbs = document.getElementById('detail-thumbs');
    detailMediaStatus = document.getElementById('detail-media-status');
    detailMediaNote = document.getElementById('detail-media-note');
    detailGalleryPrev = document.getElementById('detail-gallery-prev');
    detailGalleryNext = document.getElementById('detail-gallery-next');

    // Lightbox
    lightbox = document.getElementById('lightbox');
    lightboxImg = document.getElementById('lightbox-img');
    lightboxVideo = document.getElementById('lightbox-video');
    lightboxCounter = document.getElementById('lightbox-counter');

    lightbox.querySelector('.lightbox-close').addEventListener('click', closeLightbox);
    lightbox.querySelector('.lightbox-prev').addEventListener('click', lightboxPrev);
    lightbox.querySelector('.lightbox-next').addEventListener('click', lightboxNext);
    lightbox.addEventListener('click', function (e) {
      if (e.target === lightbox) closeLightbox();
    });
    detailModal.addEventListener('close', onDetailModalClose);
    detailModal.querySelector('.detail-modal-close').addEventListener('click', requestCloseDetailModal);
    detailModal.querySelector('.detail-modal-backdrop').addEventListener('click', requestCloseDetailModal);
    detailVideoToggle.addEventListener('click', function () {
      if (currentDetailArticle && currentDetailArticle.videoId) setDetailMedia('video');
    });
    detailGalleryPrev.addEventListener('click', function () {
      if (currentDetailImageIndex > 0) {
        setDetailMedia('image', currentDetailImageIndex - 1);
        scrollThumbIntoView(currentDetailImageIndex);
      }
    });
    detailGalleryNext.addEventListener('click', function () {
      var images = currentDetailArticle && currentDetailArticle.images;
      if (images && currentDetailImageIndex < images.length - 1) {
        setDetailMedia('image', currentDetailImageIndex + 1);
        scrollThumbIntoView(currentDetailImageIndex);
      }
    });
    window.addEventListener('resize', updateDetailGalleryArrows);

    // Mouse drag scroll for 精彩花絮
    (function () {
      var isDown = false, wasDragged = false, startX, scrollStart;
      detailThumbs.addEventListener('mousedown', function (e) {
        if (e.button !== 0) return;
        isDown = true;
        wasDragged = false;
        startX = e.clientX;
        scrollStart = detailThumbs.scrollLeft;
        detailThumbs.style.cursor = 'grabbing';
        e.preventDefault(); // prevent native button/image drag
      });
      document.addEventListener('mousemove', function (e) {
        if (!isDown) return;
        var dx = e.clientX - startX;
        if (Math.abs(dx) > 4) wasDragged = true;
        detailThumbs.scrollLeft = scrollStart - dx;
      });
      document.addEventListener('mouseup', function () {
        if (!isDown) return;
        isDown = false;
        detailThumbs.style.cursor = '';
      });
      // Block click on thumbnails if user just dragged
      detailThumbs.addEventListener('click', function (e) {
        if (wasDragged) {
          e.stopPropagation();
          e.preventDefault();
          wasDragged = false;
        }
      }, true);
    })();

    // Keyboard: Esc close, arrows navigate
    document.addEventListener('keydown', function (e) {
      // 作品詳情是原生 <dialog>，Esc 由瀏覽器關閉並觸發 close 事件，這裡不再處理
      if (e.key === 'Escape') {
        if (!lightbox.hidden) { closeLightbox(); return; }
      }
      // Detail modal arrow navigation (image mode)
      if (detailModal.open && currentDetailMode === 'image') {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          var imgs = currentDetailArticle && currentDetailArticle.images;
          if (e.key === 'ArrowLeft' && imgs && currentDetailImageIndex > 0) {
            setDetailMedia('image', currentDetailImageIndex - 1);
            scrollThumbIntoView(currentDetailImageIndex);
          }
          if (e.key === 'ArrowRight' && imgs && currentDetailImageIndex < imgs.length - 1) {
            setDetailMedia('image', currentDetailImageIndex + 1);
            scrollThumbIntoView(currentDetailImageIndex);
          }
          return;
        }
      }
      // Lightbox arrow navigation
      if (lightbox.hidden) return;
      if (e.key === 'ArrowLeft') lightboxPrev();
      if (e.key === 'ArrowRight') lightboxNext();
    });

    // Expand button
    popupExpandBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      toggleExpand();
    });

    // Popup mouse events: keep popup open when mouse enters it
    popup.addEventListener('mouseenter', function () {
      clearTimeout(popupTimer);
      clearTimeout(leaveTimer);
    });
    popup.addEventListener('mouseleave', function () {
      scheduleHidePopup();
      leaveTimer = setTimeout(function () {
        stopVideoPreview();
        allCards.forEach(function (c) { c.classList.remove('is-previewing'); });
      }, LEAVE_DELAY);
    });

    bindMute();

    // Fetch data and render
    fetchArticles().then(function () {
      renderAll();
      rebindCardEvents();
      // Deep link: open 作品詳情 if hash matches #detail/<id>
      checkDetailHash();
    });

    window.addEventListener('hashchange', checkDetailHash);
  });

  function checkDetailHash() {
    var m = window.location.hash.match(/^#detail\/(.+)$/);
    if (m && articleMap[m[1]]) {
      openDetailModal(articleMap[m[1]]);
    } else {
      closeDetailModal();
    }
  }
})();

// ── GA4 line_click：全站 LINE 連結點擊追蹤 ──
(function () {
  'use strict';
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="https://lin.ee/"], a[href^="https://line.me/"]');
    if (!a) return;
    var position = a.getAttribute('data-line-position');
    if (!position) {
      if (a.closest('.fab-line')) position = 'fab';
      else if (a.closest('header, nav')) position = 'header';
      else if (a.closest('footer')) position = 'footer';
      else position = 'body';
    }
    if (window.gtag) {
      gtag('event', 'line_click', { page_path: location.pathname, position: position, transport_type: 'beacon' });
    }
  });
})();

// ── GA4 精選作品停留時間（2026-12-08）──
// featured_view_time：精選卡片在視窗內可見 ≥50% 的累計秒數；detail_view_time：詳情彈窗開啟秒數。
// 分頁隱藏／離開頁面時結算；單次上限避免掛機灌水。GA4 需把 work_id 登記為事件層級自訂維度。
(function () {
  'use strict';
  function send(name, id, ms, cap) {
    var sec = Math.min(Math.round(ms / 1000), cap);
    if (sec < 1 || !id || !window.gtag) return;
    gtag('event', name, { work_id: id, seconds: sec, page_path: location.pathname, transport_type: 'beacon' });
  }
  var FEATURED_CAP = 60, DETAIL_CAP = 180;
  var cards = new Map(); // el -> { id, since, total }

  function flushCard(st) {
    if (st.since) { st.total += Date.now() - st.since; st.since = 0; }
    send('featured_view_time', st.id, st.total, FEATURED_CAP);
    st.total = 0;
  }
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      var st = cards.get(en.target);
      if (!st) return;
      if (en.isIntersecting && en.intersectionRatio >= 0.5) {
        if (!st.since && !document.hidden) st.since = Date.now();
      } else if (st.since || st.total) {
        flushCard(st);
      }
    });
  }, { threshold: [0, 0.5] }) : null;

  function watchRail(rail) {
    function scan() {
      cards.forEach(function (st, el) { if (!el.isConnected) cards.delete(el); });
      rail.querySelectorAll('a.poster-card[data-article-id]').forEach(function (el) {
        if (cards.has(el)) return;
        cards.set(el, { id: el.getAttribute('data-article-id'), since: 0, total: 0 });
        io.observe(el);
      });
    }
    scan();
    new MutationObserver(scan).observe(rail, { childList: true });
  }

  // 詳情彈窗
  var dlgSince = 0, dlgId = '';
  function dlgEnd() {
    if (dlgSince) send('detail_view_time', dlgId, Date.now() - dlgSince, DETAIL_CAP);
    dlgSince = 0;
  }
  function watchDialog(dlg) {
    new MutationObserver(function () {
      if (dlg.open && !dlgSince) {
        dlgSince = Date.now();
        dlgId = '';
        // hash（#detail/{id}）可能晚一拍才寫入
        requestAnimationFrame(function () {
          var m = /^#detail\/(.+)$/.exec(location.hash);
          dlgId = m ? decodeURIComponent(m[1]) : '';
        });
      } else if (!dlg.open) {
        dlgEnd();
      }
    }).observe(dlg, { attributes: true, attributeFilter: ['open'] });
  }

  function flushAll() {
    cards.forEach(function (st) { if (st.since) { st.total += Date.now() - st.since; st.since = 0; } });
    cards.forEach(function (st) { if (st.total) { send('featured_view_time', st.id, st.total, FEATURED_CAP); st.total = 0; } });
    dlgEnd();
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { flushAll(); return; }
    // 回到分頁：仍在視窗內的卡片重新計時
    if (io) cards.forEach(function (st, el) {
      var r = el.getBoundingClientRect(), h = window.innerHeight, w = window.innerWidth;
      var vis = Math.max(0, Math.min(r.bottom, h) - Math.max(r.top, 0)) * Math.max(0, Math.min(r.right, w) - Math.max(r.left, 0));
      if (r.width * r.height && vis / (r.width * r.height) >= 0.5) st.since = Date.now();
    });
    var dlg = document.getElementById('detail-modal');
    if (dlg && dlg.open && !dlgSince) dlgSince = Date.now();
  });
  window.addEventListener('pagehide', flushAll);

  function init() {
    var rail = document.querySelector('.top10-rail');
    if (rail && io) watchRail(rail);
    var dlg = document.getElementById('detail-modal');
    if (dlg) watchDialog(dlg);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
