const ImageCompressor = {
  files: [],

  setFiles(files) {
    this.files = Array.from(files).filter(f => f.type.startsWith('image/'));
    return this.files.length;
  },

  getSettings() {
    return {
      quality: parseInt(document.getElementById('imgQuality').value) / 100,
      format: document.getElementById('imgOutputFormat').value,
      maxWidth: parseInt(document.getElementById('imgMaxWidth').value),
      maxHeight: parseInt(document.getElementById('imgMaxHeight').value)
    };
  },

  compressImage(file, settings) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        const ratio = Math.min(settings.maxWidth / width, settings.maxHeight / height, 1);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        let outputType = settings.format;
        if (outputType === 'keep') {
          outputType = file.type || 'image/webp';
          if (outputType === 'image/jpg') outputType = 'image/jpeg';
        }

        let ext = outputType.split('/')[1];
        if (ext === 'jpeg') ext = 'jpg';

        canvas.toBlob((blob) => {
          URL.revokeObjectURL(img.src);
          if (blob) {
            const outName = file.name.replace(/\.[^.]+$/, '.' + ext);
            resolve({ blob, name: outName, originalSize: file.size });
          } else {
            reject(new Error('压缩失败'));
          }
        }, outputType, settings.quality);
      };
      img.onerror = () => {
        URL.revokeObjectURL(img.src);
        reject(new Error('图片加载失败: ' + file.name));
      };
      img.src = URL.createObjectURL(file);
    });
  },

  async startCompress(onProgress) {
    const settings = this.getSettings();
    const results = [];
    const total = this.files.length;
    for (let i = 0; i < total; i++) {
      try {
        const result = await this.compressImage(this.files[i], settings);
        const thumbUrl = URL.createObjectURL(this.files[i]);
        results.push({ ...result, thumbUrl });
        if (onProgress) onProgress(i + 1, total);
      } catch (e) {
        console.error('压缩失败:', this.files[i].name, e);
      }
    }
    return results;
  }
};
