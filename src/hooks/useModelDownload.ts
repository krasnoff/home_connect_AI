import { useEffect, useState } from 'react';
import { Asset } from 'expo-asset';

export function useModelDownload() {
  const [attempt, setAttempt] = useState(0);
  const [localUri, setLocalUri] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function prepareModel() {
      try {
        const model = Asset.fromModule(
          // Metro requires a static require to register bundled binary assets.
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          require('../../assets/models/mobile_actions_q8_ekv1024.litertlm')
        );
        // Release builds include this asset; development may load it from Metro.
        await model.downloadAsync();
        if (!model.localUri) throw new Error('Model file is unavailable');
        if (active) setLocalUri(model.localUri);
      } catch {
        if (active) setError('Could not prepare the bundled model. Please retry.');
      }
    }

    void prepareModel();
    return () => { active = false; };
  }, [attempt]);

  function retry() {
    setLocalUri(null);
    setError('');
    setAttempt((value) => value + 1);
  }

  return { ready: localUri !== null, localUri, error, retry };
}
