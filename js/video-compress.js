const VideoCompressor = {
  ffmpeg: null,
  loaded: false,
  loading: false,

  async loadFFmpeg(onProgress) {
    if (this.loaded) return true;
    if (this.loading) return false;
    this.loading = true;

    try {
      const { FFmpeg } = await import('https://unpkg.com/@ffmpeg/ffmpeg@0.12.10/dist/esm/index.js');
      const { toBlobURL } = await import('https://unpkg.com/@ffmpeg/util@0.12.1/dist/esm/index.js');

      this.ffmpeg = new FFmpeg();
      this.ffmpeg.on('progress', ({ progress, time }) => {
        if (onProgress) {
          onProgress(Math.round(progress * 100));
        }
      });

      const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm';
      await this.ffmpeg.load({
        coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
        wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
      });

      this.loaded = true;
      this.loading = false;
      return true;
    } catch (e) {
      console.error('FFmpeg 加载失败:', e);
      this.loading = false;
      return false;
    }
  },

  getSettings() {
    return {
      resolution: document.getElementById('vidResolution').value,
      fps: document.getElementById('vidFps').value,
      bitrate: document.getElementById('vidBitrate').value
    };
  },

  async compress(file, settings, onProgress) {
    const inputName = 'input_' + file.name;
    const outputName = 'output_' + file.name.replace(/\.[^.]+$/, '.mp4');

    const fileData = await file.arrayBuffer();
    await this.ffmpeg.writeFile(inputName, new Uint8Array(fileData));

    const args = ['-i', inputName];
    if (settings.resolution !== 'keep') {
      args.push('-vf', `scale=${settings.resolution}`);
    }
    if (settings.fps !== 'keep') {
      args.push('-r', settings.fps);
    }
    if (settings.bitrate !== 'keep') {
      args.push('-b:v', settings.bitrate);
    }
    args.push('-c:v', 'libx264', '-preset', 'fast', '-an', outputName);

    await this.ffmpeg.exec(args);
    const data = await this.ffmpeg.readFile(outputName);

    await this.ffmpeg.deleteFile(inputName);
    await this.ffmpeg.deleteFile(outputName);

    const ext = outputName.split('.').pop();
    return {
      blob: new Blob([data.buffer], { type: `video/${ext}` }),
      name: outputName,
      originalSize: file.size
    };
  },

  async startCompress(file, onProgress) {
    if (!this.loaded) {
      const ok = await this.loadFFmpeg(onProgress);
      if (!ok) throw new Error('FFmpeg 加载失败');
    }
    const settings = this.getSettings();
    return this.compress(file, settings, onProgress);
  }
};
