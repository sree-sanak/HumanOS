interface WalrusResponse {
  newlyCreated?: {
    blobObject: {
      id: string;
      storedEpoch: number;
      blobId: string;
      size: number;
      erasureCodeType: string;
      certifiedEpoch: number;
      storage: {
        id: string;
        startEpoch: number;
        endEpoch: number;
        storageSize: number;
      };
    };
    resourceOperation: {
      RegisterFromScratch?: {
        encoded_length: number;
        epochs_ahead: number;
      };
    };
  };
  alreadyCertified?: {
    blobId: string;
    event: {
      txDigest: string;
      eventSeq: string;
    };
    endEpoch: number;
  };
}

interface VideoRecord {
  blobId: string;
  objectId?: string;
  walletAddress: string;
  timestamp: number;
  fileName?: string;
  description?: string;
  size: number;
  epochs: number;
}

interface UploadOptions {
  epochs?: number;
  walletAddress?: string;
  description?: string;
}

class WalrusVideoClient {
  private publisher = 'https://publisher.walrus-testnet.walrus.space';
  private aggregator = 'https://aggregator.walrus-testnet.walrus.space';
  private defaultWallet?: string;
  private videoRegistry: Map<string, VideoRecord[]> = new Map();

  constructor(defaultWallet?: string) {
    this.defaultWallet = defaultWallet;
    this.loadRegistry();
  }

  private saveRegistry(): void {
    try {
      const data = Object.fromEntries(this.videoRegistry);
      localStorage.setItem('walrus-video-registry', JSON.stringify(data));
    } catch (error) {
      console.warn('Failed to save registry:', error);
    }
  }

  private loadRegistry(): void {
    try {
      const data = localStorage.getItem('walrus-video-registry');
      if (data) {
        const parsed = JSON.parse(data);
        this.videoRegistry = new Map(Object.entries(parsed));
      }
    } catch (error) {
      console.warn('Failed to load registry:', error);
    }
  }

  private addToRegistry(record: VideoRecord): void {
    const existing = this.videoRegistry.get(record.walletAddress) || [];
    existing.push(record);
    this.videoRegistry.set(record.walletAddress, existing);
    this.saveRegistry();
  }

  async upload(
    input: File | Blob,
    options: UploadOptions = {}
  ): Promise<WalrusResponse> {
    const { epochs = 1, walletAddress, description } = options;
    const wallet = walletAddress || this.defaultWallet;
    
    if (!wallet) {
      throw new Error('Wallet address required for upload tracking');
    }

    const formData = new FormData();
    let fileName: string | undefined;

    if (input instanceof File) {
      fileName = input.name;
      formData.append('file', input);
    } else if (input instanceof Blob) {
      formData.append('file', input, fileName || 'video.mp4');
    }

    const response = await fetch(`${this.publisher}/v1/blobs?epochs=${epochs}`, {
      method: 'PUT',
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`Upload failed: ${response.status} ${response.statusText}`);
    }

    const result = await response.json() as WalrusResponse;
    
    if (result.newlyCreated) {
      const record: VideoRecord = {
        blobId: result.newlyCreated.blobObject.blobId,
        objectId: result.newlyCreated.blobObject.id,
        walletAddress: wallet,
        timestamp: Date.now(),
        fileName,
        description,
        size: result.newlyCreated.blobObject.size,
        epochs
      };
      
      this.addToRegistry(record);
    }

    return result;
  }

  async download(blobId: string): Promise<ArrayBuffer> {
    const response = await fetch(`${this.aggregator}/v1/blobs/${blobId}`);
    
    if (!response.ok) {
      throw new Error(`Download failed: ${response.status} ${response.statusText}`);
    }

    return await response.arrayBuffer();
  }

  getVideoUrl(blobId: string): string {
    return `${this.aggregator}/v1/blobs/${blobId}`;
  }

  getVideosByWallet(walletAddress: string): VideoRecord[] {
    return this.videoRegistry.get(walletAddress) || [];
  }

  searchVideos(walletAddress: string, searchTerm: string): VideoRecord[] {
    const videos = this.getVideosByWallet(walletAddress);
    const term = searchTerm.toLowerCase();
    
    return videos.filter(video => 
      (video.fileName && video.fileName.toLowerCase().includes(term)) ||
      (video.description && video.description.toLowerCase().includes(term))
    );
  }

  async downloadAllByWallet(walletAddress: string): Promise<Array<{ record: VideoRecord; data: ArrayBuffer }>> {
    const videos = this.getVideosByWallet(walletAddress);
    const results = [];
    
    for (const record of videos) {
      try {
        const data = await this.download(record.blobId);
        results.push({ record, data });
      } catch (error) {
        console.error(`Failed to download ${record.blobId}:`, error);
      }
    }
    
    return results;
  }
}

export { WalrusVideoClient, type WalrusResponse, type VideoRecord, type UploadOptions };