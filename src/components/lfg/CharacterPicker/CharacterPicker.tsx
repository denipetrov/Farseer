import { useId } from 'react';
import type { MyCharacter } from '@/api/account';
import { ownCharacterKey } from '@/lib/lfg/lfg';
import { MyCharacterCard } from '@/components/account/MyCharacterCard/MyCharacterCard';
import styles from './CharacterPicker.module.css';

/**
 * One of the account's characters, picked from their My characters cards (the user,
 * 2026-12-17; posting a listing, asking to join one): a hidden radio under each card, so the
 * arrow keys move between them. `value` is the picked one's `ownCharacterKey`.
 */
export function CharacterPicker({
  characters,
  value,
  onChange,
}: {
  characters: readonly MyCharacter[];
  value: string;
  onChange: (character: MyCharacter) => void;
}) {
  const name = useId();
  return (
    <span className={styles.characters}>
      {characters.map((c) => {
        const key = ownCharacterKey(c);
        return (
          <label key={key} className={styles.character}>
            <input
              type="radio"
              name={name}
              className={styles.characterRadio}
              checked={value === key}
              onChange={() => onChange(c)}
            />
            <MyCharacterCard character={c} className={styles.characterCard} />
          </label>
        );
      })}
    </span>
  );
}
