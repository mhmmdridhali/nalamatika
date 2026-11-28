import type { MathfieldElement } from 'mathlive';
import type * as React from 'react';

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'math-field': React.DetailedHTMLProps<
        React.HTMLAttributes<MathfieldElement> & {
          'math-virtual-keyboard-policy'?: 'auto' | 'manual' | 'sandboxed';
          'read-only'?: boolean;
          placeholder?: string;
        },
        MathfieldElement
      >;
    }
  }
}
