const PPTCompressor = {
  zip: null,
  fileName: '',
  mediaFiles: [],
  targetMB: 0,

  async loadPPTX(file) {
    this.fileName = file.name;
    const data = await file.arrayBuffer();
    this.zip = await JSZip.loadAsync(data);
    this.mediaFiles = [];

    const mediaFolder = this.zip.folder('ppt/media');
    if (!mediaFolder) {
      throw new Error('PPT文件中未找到媒体资源');
    }

    await mediaFolder.forEach(async (relativePath, zipEntry) => {
      const type = getMediaType(relativePath);
      if (type === 'other') return;

      const entry = await zipEntry.async('uint8array');
      this.mediaFiles.push({
        path: relativePath,
        type,
        size: entry.length,
        data: entry,
        originalData: entry,
        selected: true,
        compressed: false
      });
    });

    this.mediaFiles.sort((a, b) => b.size - a.size);

    const totalSize = this.mediaFiles.reduce((s, f) => s + f.size, 0);
    return {
      fileName: file.name,
      totalSize,
      mediaFiles: this.mediaFiles
    };
  },

  async compressImageEntry(data, quality, maxWidth, maxHeight) {
    return new Promise((resolve, reject) => {
      const blob = new Blob([data]);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob((resultBlob) => {
          URL.revokeObjectURL(img.src);
          if (resultBlob) {
            resultBlob.arrayBuffer().then(buf => resolve(new Uint8Array(buf)));
          } else {
            resolve(data);
          }
        }, 'image/jpeg', quality);
      };
      img.onerror = () => {
        URL.revokeObjectURL(img.src);
        resolve(data);
      };
      img.src = URL.createObjectURL(blob);
    });
  },

  async compressVideoEntry(data, filename, targetSize) {
    if (!VideoCompressor.loaded) {
      const ok = await VideoCompressor.loadFFmpeg();
      if (!ok) return data;
    }

    const inputName = 'ppt_input_' + filename;
    const outputName = 'ppt_output_' + filename.replace(/\.[^.]+$/, '.mp4');
    const origSize = data.length;

    let bitrate = Math.floor((targetSize * 8 * 1024) / 10);
    if (bitrate < 100) bitrate = 100;

    try {
      await VideoCompressor.ffmpeg.writeFile(inputName, data);
      await VideoCompressor.ffmpeg.exec([
        '-i', inputName,
        '-b:v', bitrate + 'k',
        '-preset', 'ultrafast',
        '-an',
        outputName
      ]);
      const result = await VideoCompressor.ffmpeg.readFile(outputName);
      await VideoCompressor.ffmpeg.deleteFile(inputName);
      await VideoCompressor.ffmpeg.deleteFile(outputName);

      if (result.length < origSize) {
        return result;
      }
      return data;
    } catch (e) {
      console.error('视频压缩失败:', filename, e);
      try { await VideoCompressor.ffmpeg.deleteFile(inputName); } catch(_) {}
      try { await VideoCompressor.ffmpeg.deleteFile(outputName); } catch(_) {}
      return data;
    }
  },

  async compressSelected(onProgress, targetMB) {
    const total = this.mediaFiles.filter(f => f.selected).length;
    let processed = 0;
    const targetBytes = targetMB ? targetMB * 1024 * 1024 : Infinity;

    const videos = this.mediaFiles.filter(f => f.selected && f.type === 'video');
    const images = this.mediaFiles.filter(f => f.selected && f.type === 'image');

    for (const file of videos) {
      const targetVideoSize = targetBytes !== Infinity
        ? Math.floor(targetBytes / (videos.length + images.length))
        : file.size * 0.5;
      file.data = await this.compressVideoEntry(file.data, file.path.split('/').pop(), targetVideoSize);
      file.compressed = file.data.length < file.size;
      processed++;
      if (onProgress) onProgress(processed, total, 'video');
    }

    for (const file of images) {
      let quality = 0.6;
      let maxWidth = 1200;
      let maxHeight = 800;
      const targetImgSize = targetBytes !== Infinity
        ? Math.floor(targetBytes / (videos.length + images.length))
        : file.size * 0.5;

      for (let q = 8; q >= 2; q--) {
        file.data = await this.compressImageEntry(file.originalData, q / 10, maxWidth, maxHeight);
        if (file.data.length <= targetImgSize || q === 2) break;
      }

      file.compressed = file.data.length < file.size;
      processed++;
      if (onProgress) onProgress(processed, total, 'image');
    }

    if (targetBytes !== Infinity) {
      const currentTotal = this.mediaFiles.reduce((s, f) => s + f.data.length, 0);
      if (currentTotal > targetBytes) {
        for (const file of this.mediaFiles.filter(f => f.selected && f.type === 'image')) {
          for (let q = 5; q >= 1; q--) {
            file.data = await this.compressImageEntry(file.originalData, q / 10, 800, 600);
            const now = this.mediaFiles.reduce((s, f) => s + f.data.length, 0);
            if (now <= targetBytes) break;
          }
          if (this.mediaFiles.reduce((s, f) => s + f.data.length, 0) <= targetBytes) break;
        }
      }
    }

    return this.mediaFiles;
  },

  async rebuildPPTX() {
    for (const file of this.mediaFiles) {
      this.zip.file(file.path, file.data);
    }
    return this.zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
  },

  getTotalSize() {
    return this.mediaFiles.reduce((s, f) => s + f.data.length, 0);
  },

  getOriginalTotalSize() {
    return this.mediaFiles.reduce((s, f) => s + f.size, 0);
  },

  reset() {
    this.zip = null;
    this.fileName = '';
    this.mediaFiles = [];
    this.targetMB = 0;
  }
};
