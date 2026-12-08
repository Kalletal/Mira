export interface LoginLockoutOptions {
  /** Délai de base (ms) appliqué après le seuil d'échecs ; croît ensuite. */
  baseMs?: number;
  /** Nombre d'échecs consécutifs avant verrouillage. */
  maxFailures?: number;
}

interface Entry {
  count: number;
  lockedUntil: number;
}

/**
 * ACC-3 — délai anti-force brute croissant : après `maxFailures` échecs de
 * connexion consécutifs (clé pseudo+IP), chaque nouvelle tentative est refusée
 * tant que le verrou dure ; la durée du verrou croît avec les échecs suivants.
 */
export class LoginLockout {
  private entries = new Map<string, Entry>();
  private readonly baseMs: number;
  private readonly maxFailures: number;

  constructor(options: LoginLockoutOptions = {}) {
    this.baseMs = options.baseMs ?? 60_000;
    this.maxFailures = options.maxFailures ?? 5;
  }

  isLocked(key: string): boolean {
    return (this.entries.get(key)?.lockedUntil ?? 0) > Date.now();
  }

  retryAfterSeconds(key: string): number {
    const until = this.entries.get(key)?.lockedUntil ?? 0;
    return Math.max(1, Math.ceil((until - Date.now()) / 1000));
  }

  /** Enregistre un échec ; renvoie true si le verrou est désormais actif. */
  recordFailure(key: string): boolean {
    const entry = this.entries.get(key) ?? { count: 0, lockedUntil: 0 };
    entry.count += 1;
    if (entry.count >= this.maxFailures) {
      // Délai croissant : base * (nb échecs au-delà du seuil).
      entry.lockedUntil = Date.now() + this.baseMs * (entry.count - this.maxFailures + 1);
    }
    this.entries.set(key, entry);
    return entry.lockedUntil > Date.now();
  }

  reset(key: string): void {
    this.entries.delete(key);
  }
}