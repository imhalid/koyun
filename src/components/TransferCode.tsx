import { memo, useEffect, useMemo, useState } from 'react';
import { PixelRatio, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { encode } from 'uqr';
import { createTransfer } from '../lib/transfer';

/** Long enough for a slow phone's camera to see each code at least once or twice. */
const CODE_MS = 120;
/** White edge around the code, in modules; readers need it to find the corners. */
const QUIET = 4;

/** Plays `text` as an endless series of QR codes. Always black on white, also in dark mode. */
export const TransferCode = memo(function TransferCode({ text, size }: { text: string; size: number }) {
  const transfer = useMemo(() => createTransfer(text), [text]);
  const [seq, setSeq] = useState(0);

  useEffect(() => {
    setSeq(0);
    if (transfer.chunks === 1) return; // everything fits in one still code
    const timer = setInterval(() => setSeq((n) => n + 1), CODE_MS);
    return () => clearInterval(timer);
  }, [transfer]);

  const { d, modules } = useMemo(() => draw(transfer.code(seq)), [transfer, seq]);
  const total = modules + 2 * QUIET;
  // whole pixels per module, so edges stay sharp
  const side = (Math.floor(PixelRatio.getPixelSizeForLayoutSize(size) / total) * total) / PixelRatio.get();

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' }}>
      <Svg width={side} height={side} viewBox={`${-QUIET} ${-QUIET} ${total} ${total}`}>
        <Path d={d} stroke="#000" strokeWidth={1} />
      </Svg>
    </View>
  );
});

/** The dark modules as one path: a horizontal line for every run in a row. */
function draw(code: string) {
  // The data is already scrambled by compression, so any mask will do; choosing
  // the "best" one would cost eight times the work.
  const { data, size } = encode(code, { ecc: 'L', boostEcc: false, maskPattern: 2, border: 0 });
  let d = '';
  for (let y = 0; y < size; y++) {
    const row = data[y];
    for (let x = 0; x < size; x++) {
      if (!row[x]) continue;
      const from = x;
      while (x < size && row[x]) x++;
      d += `M${from} ${y + 0.5}h${x - from}`;
    }
  }
  return { d, modules: size };
}
