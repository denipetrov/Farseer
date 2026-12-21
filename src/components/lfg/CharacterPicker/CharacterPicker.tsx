import { useId } from 'react';
import type { MyCharacter } from '@/api/account';
import { ownCharacterKey } from '@/lib/lfg/lfg';
import { MyCharacterCard } from '@/components/account/MyCharacterCard/MyCharacterCard';
import styles from './CharacterPicker.module.css';

/**
 * One of the account's characters, picked from their My characters cards (the user,
 * 2026-12-17; posting a listing, asking to join one): a hidden radio under each card, so the
 * arrow keys move between them. `value` is the picked one's `ownCharacterKey`. `unavailable`
 * says why a character can't be picked here (a guild post: "Not in a guild"): shown, dimmed,
 * the reason on it.
 */
export function CharacterPicker({
  characters,
  value,
  onChange,
  unavailable,
}: {
  characters: readonly MyCharacter[];
  value: string;
  onChange: (character: MyCharacter) => void;
  unavailable?: (character: MyCharacter) => string | null;
}) {
  const name = useId();
  return (
    <span className={styles.characters}>
      {characters.map((c) => {
        const key = ownCharacterKey(c);
        const reason = unavailable?.(c) ?? null;
        return (
          <label
            key={key}
            className={styles.character}
            data-unavailable={reason ? true : undefined}
            title={reason ?? undefined}
          >
            <input
              type="radio"
              name={name}
              className={styles.characterRadio}
              checked={value === key}
              disabled={!!reason}
              onChange={() => onChange(c)}
            />
            <MyCharacterCard
              character={c}
              className={styles.characterCard}
              selected={value === key}
            >
              {reason && <span className={styles.reason}>{reason}</span>}
            </MyCharacterCard>
          </label>
        );
      })}
    </span>
  );
}
