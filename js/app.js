document.addEventListener('DOMContentLoaded', () => {
  // === Theme ===
  const themeToggle = document.getElementById('themeToggle');
  const savedTheme = localStorage.getItem('theme');
  if (savedTheme === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
    themeToggle.checked = true;
  }
  themeToggle.addEventListener('change', () => {
    const dark = themeToggle.checked;
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : '');
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  });

  // === Tabs ===
  document.querySelectorAll('.tabs .tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tabs .tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById('panel-' + tab.dataset.tab).classList.add('active');
    });
  });

  // === PPT Mode Toggle ===
  document.querySelectorAll('.ppt-mode-toggle .tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.ppt-mode-toggle .tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
    });
  });

  // === Drag & Drop Helper ===
  function setupDropZone(zoneId, inputId, callback) {
    const zone = document.getElementById(zoneId);
    const input = document.getElementById(inputId);
    zone.addEventListener('click', (e) => {
      if (e.target.tagName !== 'LABEL' && e.target.tagName !== 'INPUT') input.click();
    });
    input.addEventListener('change', () => callback(input.files));
    zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('dragover'); });
    zone.addEventListener('dragleave', () => zone.classList.remove('dragover'));
    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.classList.remove('dragover');
      callback(e.dataTransfer.files);
    });
  }

  // === Range Sliders ===
  document.getElementById('imgQuality').addEventListener('input', (e) => {
    document.getElementById('imgQualityVal').textContent = e.target.value;
  });
  document.getElementById('imgMaxWidth').addEventListener('input', (e) => {
    document.getElementById('imgMaxWidthVal').textContent = e.target.value;
  });
  document.getElementById('imgMaxHeight').addEventListener('input', (e) => {
    document.getElementById('imgMaxHeightVal').textContent = e.target.value;
  });

  // ========== IMAGE COMPRESS ==========
  setupDropZone('imageDropZone', 'imageInput', (files) => {
    const count = ImageCompressor.setFiles(files);
    if (count > 0) {
      document.getElementById('imageSettings').style.display = 'block';
    }
  });

  document.getElementById('imgStartBtn').addEventListener('click', async () => {
    if (!ImageCompressor.files.length) return;
    const btn = document.getElementById('imgStartBtn');
    btn.disabled = true;
    btn.textContent = '压缩中...';
    const container = document.getElementById('imageResults');
    container.innerHTML = '';

    try {
      const results = await ImageCompressor.startCompress((cur, total) => {
        btn.textContent = `压缩中... (${cur}/${total})`;
      });

      results.forEach(r => {
        const item = createResultItem(r.name, r.originalSize, r.blob, r.thumbUrl);
        item.name = r.name;
        container.appendChild(item.element);
      });

      if (results.length > 0) {
        createResultSummary(results, container, 'image');
      }
    } catch (e) {
      container.innerHTML = `<div class="result-item" style="color:var(--danger);">错误: ${e.message}</div>`;
    }

    btn.disabled = false;
    btn.textContent = '开始压缩';
  });

  document.getElementById('imgClearBtn').addEventListener('click', () => {
    ImageCompressor.files = [];
    document.getElementById('imageResults').innerHTML = '';
    document.getElementById('imageSettings').style.display = 'none';
    document.getElementById('imageInput').value = '';
  });

  // ========== VIDEO COMPRESS ==========
  let videoFile = null;

  setupDropZone('videoDropZone', 'videoInput', (files) => {
    if (files.length > 0) {
      videoFile = files[0];
      document.getElementById('videoSettings').style.display = 'block';
    }
  });

  document.getElementById('vidStartBtn').addEventListener('click', async () => {
    if (!videoFile) return;
    const btn = document.getElementById('vidStartBtn');
    const progContainer = document.getElementById('vidProgressContainer');
    const progFill = document.getElementById('vidProgressFill');
    const progText = document.getElementById('vidProgressText');

    btn.disabled = true;
    btn.textContent = '准备中...';
    progContainer.style.display = 'flex';
    progFill.style.width = '0%';
    progText.textContent = '加载 FFmpeg...';
    const container = document.getElementById('videoResults');
    container.innerHTML = '';

    try {
      const result = await VideoCompressor.startCompress(videoFile, (progress) => {
        progFill.style.width = progress + '%';
        progText.textContent = progress + '%';
        btn.textContent = `压缩中... ${progress}%`;
      });

      const item = createResultItem(result.name, result.originalSize, result.blob);
      item.name = result.name;
      container.appendChild(item.element);
    } catch (e) {
      container.innerHTML = `<div class="result-item" style="color:var(--danger);">错误: ${e.message}</div>`;
    }

    btn.disabled = false;
    btn.textContent = '开始压缩';
    progContainer.style.display = 'none';
  });

  document.getElementById('vidClearBtn').addEventListener('click', () => {
    videoFile = null;
    document.getElementById('videoResults').innerHTML = '';
    document.getElementById('videoSettings').style.display = 'none';
    document.getElementById('videoInput').value = '';
    document.getElementById('vidProgressContainer').style.display = 'none';
  });

  // ========== PPT COMPRESS ==========
  setupDropZone('pptDropZone', 'pptInput', async (files) => {
    if (files.length === 0) return;
    const file = files[0];
    const container = document.getElementById('pptMediaList');
    container.innerHTML = '<p style="text-align:center;padding:20px;color:var(--text-secondary);">分析中...</p>';
    document.getElementById('pptAnalysis').style.display = 'block';

    try {
      const info = await PPTCompressor.loadPPTX(file);
      document.getElementById('pptFileName').textContent = info.fileName;
      document.getElementById('pptOrigSize').textContent = formatSize(info.totalSize);
      renderMediaList(info.mediaFiles);
    } catch (e) {
      container.innerHTML = `<p style="color:var(--danger);padding:20px;text-align:center;">${e.message}</p>`;
    }
  });

  function renderMediaList(files) {
    const container = document.getElementById('pptMediaList');
    container.innerHTML = '';

    if (files.length === 0) {
      container.innerHTML = '<p style="text-align:center;padding:20px;color:var(--text-secondary);">未找到媒体资源</p>';
      return;
    }

    files.forEach((file, index) => {
      const item = document.createElement('div');
      item.className = 'media-item';
      const statusText = file.compressed
        ? `<span class="compress-status compressed-size">${formatSize(file.data.length)}</span>`
        : '';

      item.innerHTML = `
        <input type="checkbox" ${file.selected ? 'checked' : ''} data-index="${index}">
        <div class="media-icon ${getMediaClass(file.type)}">${getMediaIcon(file.type)}</div>
        <div class="media-info">
          <div class="media-name" title="${file.path}">${file.path.split('/').pop()}</div>
          <div class="media-meta">${file.type === 'video' ? '视频' : '图片'}</div>
        </div>
        <div class="media-size">${formatSize(file.size)}</div>
        ${statusText}
      `;

      item.querySelector('input[type="checkbox"]').addEventListener('change', (e) => {
        PPTCompressor.mediaFiles[index].selected = e.target.checked;
      });

      container.appendChild(item);
    });
  }

  document.getElementById('pptStartBtn').addEventListener('click', async () => {
    const btn = document.getElementById('pptStartBtn');
    const progContainer = document.getElementById('pptProgressContainer');
    const progFill = document.getElementById('pptProgressFill');
    const progText = document.getElementById('pptProgressText');

    const targetMB = parseFloat(document.getElementById('pptTargetSize').value) || 0;

    btn.disabled = true;
    progContainer.style.display = 'flex';
    const container = document.getElementById('pptResults');
    container.innerHTML = '';

    try {
      await PPTCompressor.compressSelected((cur, total, type) => {
        const pct = Math.round((cur / total) * 100);
        progFill.style.width = pct + '%';
        progText.textContent = `压缩${type === 'video' ? '视频' : '图片'}... (${cur}/${total})`;
        btn.textContent = `压缩中... ${pct}%`;
      }, targetMB);

      renderMediaList(PPTCompressor.mediaFiles);

      const blob = await PPTCompressor.rebuildPPTX();
      const origSize = PPTCompressor.getOriginalTotalSize();
      const newTotalSize = PPTCompressor.getTotalSize();

      const item = document.createElement('div');
      item.className = 'result-item';
      item.innerHTML = `
        <div class="result-thumb" style="display:flex;align-items:center;justify-content:center;font-size:1.5rem;">📊</div>
        <div class="result-info">
          <div class="result-name" title="${PPTCompressor.fileName}">${PPTCompressor.fileName}</div>
          <div class="result-sizes">
            <span class="original">${formatSize(origSize)}</span> →
            <span class="compressed">${formatSize(newTotalSize)}</span>
            <span class="ratio">-${calcRatio(origSize, newTotalSize)}%</span>
          </div>
        </div>
        <div class="result-actions">
          <button class="btn-download">下载</button>
        </div>
      `;
      item.querySelector('.btn-download').onclick = () => {
        downloadBlob(blob, PPTCompressor.fileName);
      };
      container.appendChild(item);
    } catch (e) {
      container.innerHTML = `<div class="result-item" style="color:var(--danger);">错误: ${e.message}</div>`;
    }

    btn.disabled = false;
    btn.textContent = '开始压缩';
    progContainer.style.display = 'none';
  });

  document.getElementById('pptAutoBtn').addEventListener('click', () => {
    if (!PPTCompressor.mediaFiles.length) return;
    const targetMB = parseFloat(document.getElementById('pptTargetSize').value);
    if (!targetMB || targetMB <= 0) {
      alert('请先输入目标大小 (MB)');
      return;
    }
    PPTCompressor.mediaFiles.forEach(f => f.selected = true);
    document.getElementById('pptStartBtn').click();
  });

  document.getElementById('pptClearBtn').addEventListener('click', () => {
    PPTCompressor.reset();
    document.getElementById('pptAnalysis').style.display = 'none';
    document.getElementById('pptResults').innerHTML = '';
    document.getElementById('pptInput').value = '';
    document.getElementById('pptMediaList').innerHTML = '';
    document.getElementById('pptProgressContainer').style.display = 'none';
  });
});
