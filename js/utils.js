function formatSize(bytes) {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return (bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 2) + ' ' + units[i];
}

function calcRatio(original, compressed) {
  return ((1 - compressed / original) * 100).toFixed(1);
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getFileExt(filename) {
  return filename.split('.').pop().toLowerCase();
}

function isImageFile(filename) {
  const ext = getFileExt(filename);
  return ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'tiff', 'emf'].includes(ext);
}

function isVideoFile(filename) {
  const ext = getFileExt(filename);
  return ['mp4', 'avi', 'mov', 'wmv', 'flv', 'webm', 'mkv', 'm4v', '3gp'].includes(ext);
}

function getMediaType(filename) {
  if (isVideoFile(filename)) return 'video';
  if (isImageFile(filename)) return 'image';
  return 'other';
}

function getMediaIcon(type) {
  return type === 'video' ? '🎬' : '🖼️';
}

function getMediaClass(type) {
  return type === 'video' ? 'video' : 'image';
}

function createResultItem(name, originalSize, compressedBlob, thumbUrl) {
  const div = document.createElement('div');
  div.className = 'result-item';
  const compressedSize = compressedBlob.size;
  const ratio = calcRatio(originalSize, compressedSize);
  const saved = originalSize - compressedSize;

  div.innerHTML = `
    ${thumbUrl ? `<img class="result-thumb" src="${thumbUrl}" alt="">` : '<div class="result-thumb" style="display:flex;align-items:center;justify-content:center;font-size:1.5rem;">📄</div>'}
    <div class="result-info">
      <div class="result-name" title="${name}">${name}</div>
      <div class="result-sizes">
        <span class="original">${formatSize(originalSize)}</span> →
        <span class="compressed">${formatSize(compressedSize)}</span>
        <span class="ratio">-${ratio}%</span>
      </div>
    </div>
    <div class="result-actions">
      <button class="btn-download">下载</button>
    </div>
  `;

  div.querySelector('.btn-download').onclick = () => {
    const ext = getFileExt(name);
    let type = compressedBlob.type;
    let downloadName = name;
    if (!type && ext) {
      type = 'image/' + ext.replace('jpg', 'jpeg');
    }
    const newBlob = new Blob([compressedBlob], { type });
    downloadBlob(newBlob, downloadName);
  };

  return { element: div, originalSize, compressedSize, blob: compressedBlob };
}

function createResultSummary(results, container, label) {
  if (results.length <= 1) return;
  const totalOrig = results.reduce((s, r) => s + r.originalSize, 0);
  const totalComp = results.reduce((s, r) => s + r.compressedSize, 0);
  const totalRatio = calcRatio(totalOrig, totalComp);

  const summary = document.createElement('div');
  summary.className = 'result-total';
  summary.innerHTML = `
    <span>共 ${results.length} 个文件: ${formatSize(totalOrig)} → ${formatSize(totalComp)} (-${totalRatio}%)</span>
    <button class="btn-download-all">打包下载</button>
  `;
  summary.querySelector('.btn-download-all').onclick = async () => {
    const zip = new JSZip();
    results.forEach((r, i) => {
      const ext = getFileExt(r.name || `file_${i}`);
      let type = r.blob.type;
      if (!type && ext) type = 'image/' + ext.replace('jpg', 'jpeg');
      zip.file(r.name || `file_${i}`, r.blob);
    });
    const content = await zip.generateAsync({ type: 'blob' });
    downloadBlob(content, `${label || 'compressed'}_files.zip`);
  };
  container.appendChild(summary);
}
