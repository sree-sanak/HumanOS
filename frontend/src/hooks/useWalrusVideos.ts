import { useState, useEffect, useCallback, useMemo } from "react";
import { useAccount } from "wagmi";
import { WalrusVideoClient, VideoRecord } from "@/lib/walrus-client";

export function useWalrusVideos() {
  const { address } = useAccount();
  const [videos, setVideos] = useState<VideoRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const walrusClient = useMemo(() => new WalrusVideoClient(address), [address]);

  const refreshVideos = useCallback(() => {
    if (!address) {
      setVideos([]);
      return;
    }

    try {
      setLoading(true);
      const userVideos = walrusClient.getVideosByWallet(address);
      setVideos(userVideos);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load videos');
    } finally {
      setLoading(false);
    }
  }, [address, walrusClient]);

  const searchVideos = (searchTerm: string): VideoRecord[] => {
    if (!address) return [];
    return walrusClient.searchVideos(address, searchTerm);
  };

  const downloadAllVideos = async () => {
    if (!address) return [];
    try {
      return await walrusClient.downloadAllByWallet(address);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to download videos');
      return [];
    }
  };

  useEffect(() => {
    refreshVideos();
  }, [address, refreshVideos]);

  return {
    videos,
    loading,
    error,
    refreshVideos,
    searchVideos,
    downloadAllVideos
  };
}