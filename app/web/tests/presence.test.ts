import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CURSOR_COLORS,
  CURSOR_TIMEOUT_MS,
  DRAG_PREVIEW_TIMEOUT_MS,
  applyPresenceReservation,
  cursorColorFor,
  cursorLabelForeground,
  purgeReservedIds,
  decideGesture,
  denialToast,
  diffPositions,
  emptyTally,
  isPreviewExpired,
  isTallyComplete,
  memberInitials,
  mergeDragFrame,
  nextCursorEmission,
  purgeExpiredCursors,
  CURSOR_LERP_TAU_MS,
  CURSOR_SNAP_PX,
  removePreviewIds,
  replaceCursors,
  stepToward,
  snapshotPositions,
  tallyReserve,
} from '../src/presence';

/**
 * Cas de la matrice E03/S1 couvrant presence.ts : réduction/annulation du geste sur refus nommé
 * (REQ-05), delta des frames émetteur (REQ-07a), agrégation et expiration orpheline 3 s chez le
 * receveur (REQ-08b). Doctrine pure `selection.test.ts` — aucun DOM, aucune socket.
 */

describe('présence E03/S1 — réservation par lot', () => {
  it('un lot entièrement accordé : proceed sans note de refus', () => {
    const tally = tallyReserve(tallyReserve(emptyTally(), { type: 'edit.granted', elementId: 'e1' }), { type: 'edit.granted', elementId: 'e2' });
    assert.deepEqual(decideGesture(tally), { kind: 'proceed', grantedIds: ['e1', 'e2'], deniedNote: null });
  });

  it('un lot partiellement refusé réduit au sous-ensemble accordé avec toast nommé (REQ-05)', () => {
    const tally = tallyReserve(
      tallyReserve(emptyTally(), { type: 'edit.granted', elementId: 'e1' }),
      { type: 'edit.denied', elementId: 'e2', holder: 'marc' },
    );
    assert.deepEqual(decideGesture(tally), { kind: 'proceed', grantedIds: ['e1'], deniedNote: "Élément en cours d'édition par marc." });
  });

  it('un lot entièrement refusé annule le geste avec toast nommé du détenteur (INV-1b)', () => {
    const tally = tallyReserve(emptyTally(), { type: 'edit.denied', elementId: 'e1', holder: 'aline' });
    assert.deepEqual(decideGesture(tally), { kind: 'cancel', deniedNote: "Élément en cours d'édition par aline." });
  });

  it('un refus sans détenteur nommé annule avec le repli nommé — jamais muet (INV-1b)', () => {
    const tally = tallyReserve(emptyTally(), { type: 'edit.denied', elementId: 'e1' });
    assert.equal(decideGesture(tally).kind, 'cancel');
  });

  it('le toast nommé retombe sur un repli nommé si le détenteur est absent (jamais muet)', () => {
    assert.equal(denialToast(undefined), "Élément en cours d'édition par un membre de l’équipe.");
    const tally = tallyReserve(emptyTally(), { type: 'edit.denied', elementId: 'e1' });
    assert.equal(decideGesture(tally).kind, 'cancel');
  });

  it('les réponses hors contrat sont ignorées ; la complétude compte les ids vus', () => {
    const tally = tallyReserve(emptyTally(), { type: 'drag.frame' }); // motif étranger au lot.
    assert.deepEqual(tally, emptyTally());
    assert.equal(isTallyComplete(tallyReserve(emptyTally(), { type: 'edit.granted', elementId: 'e1' }), 2), false);
    const full = tallyReserve(tallyReserve(emptyTally(), { type: 'edit.granted', elementId: 'e1' }), { type: 'edit.denied', elementId: 'e2', holder: 'x' });
    assert.equal(isTallyComplete(full, 2), true);
  });
});

describe('présence E03/S1 — frames de drag émetteur (REQ-07a)', () => {
  it('ne rien émettre quand aucune position n\'a bougé depuis le dernier envoi', () => {
    const previous = snapshotPositions([
      { id: 'e1', x: 10, y: 20 },
      { id: 'e2', x: 30, y: 40 },
    ]);
    assert.deepEqual(diffPositions(previous, [
      { id: 'e1', x: 10, y: 20 },
      { id: 'e2', x: 30, y: 40 },
    ]), []);
  });

  it('émettre uniquement les ids réellement déplacés — delta depuis l\'envoi précédent', () => {
    const previous = snapshotPositions([{ id: 'e1', x: 10, y: 20 }]);
    assert.deepEqual(diffPositions(previous, [
      { id: 'e1', x: 42, y: 55 }, // déplacé.
      { id: 'e3', x: 7, y: 8 }, // inconnu du dernier envoi : émis.
    ]), [
      { id: 'e1', x: 42, y: 55 },
      { id: 'e3', x: 7, y: 8 },
    ]);
  });

  it('le snapshot suivant devient la base du prochain delta', () => {
    const first = [{ id: 'e1', x: 0, y: 0 }];
    const sent = snapshotPositions(first);
    assert.deepEqual(diffPositions(sent, first), []); // renvoyé inchangé → rien émis.
    const moved = diffPositions(sent, [{ id: 'e1', x: 5, y: 0 }]);
    assert.equal(snapshotPositions(moved).get('e1')?.x, 5);
  });
});

describe('présence E03/S1 — prévisualisations receveur (REQ-08a/REQ-08b)', () => {
  it('fusionne les frames en positions absolues et horodate la dernière frame', () => {
    const merged = mergeDragFrame(null, [{ id: 'e1', x: 5, y: 6 }], 1000);
    const grown = mergeDragFrame(merged, [{ id: 'e2', x: 7, y: 8 }, { id: 'e1', x: 9, y: 9 }], 1200);
    assert.equal(grown.positions.size, 2);
    assert.deepEqual({ ...grown.positions.get('e1') }, { id: 'e1', x: 9, y: 9 }); // dernière valeur gagne.
    assert.equal(grown.lastFrameAt, 1200);
  });

  it('expire la preview dès 3 s sans frame ni fin — pas avant (REQ-08b)', () => {
    const state = mergeDragFrame(null, [{ id: 'e1', x: 1, y: 1 }], 5000);
    assert.equal(DRAG_PREVIEW_TIMEOUT_MS, 3000); // borne du story, gelée ici.
    assert.equal(isPreviewExpired(state, 7999), false); // 2999 ms : encore vivante.
    assert.equal(isPreviewExpired(state, 8000), true); // exactement 3 s : expirée (borne >=).
    assert.equal(isPreviewExpired(null, 99999), false); // rien à expirer.
  });

  it('retire les ids remplacés par la vérité serveur et vide l\'état si tout part', () => {
    const state = mergeDragFrame(null, [
      { id: 'e1', x: 1, y: 1 },
      { id: 'e2', x: 2, y: 2 },
    ], 0);
    const trimmed = removePreviewIds(state, new Set(['e1']));
    assert.equal(trimmed.positions.size, 1);
    const emptied = removePreviewIds(trimmed, new Set(['e2']));
    assert.equal(emptied.positions.size, 0);
    // Preview vide : plus jamais « expirée » — il n'y a plus rien à peindre.
    assert.equal(isPreviewExpired(emptied, 99_999), false);
  });

  it('les frames malformées ne cassent pas la fusion', () => {
    const state = mergeDragFrame(null, [{ id: '', x: 0, y: 0 }, null as never], 10);
    assert.equal(state.positions.size, 0); // id absent ignoré, payload nul ignoré.
  });
});

/**
 * Cas de la matrice E03/S2 côté pur : garde d'émission delta du curseur (REQ-10a), remplacement daté de
 * l'agrégat `presence.cursors` et lignes malformées ignorées (REQ-10b), couleur d'avatar avec repli index 0
 * déterministe + palette pinée à 20 teintes (REQ-10c — dérive client↔serveur impossible, le serveur importe
 * la MÊME liste pour son userId mod n) et expiration exacte à 5 s avec purge idempotente (REQ-11).
 */
describe('présence E03/S2 — garde d\u2019émission du curseur (REQ-10a)', () => {
  it('le premier point est toujours émis', () => {
    assert.deepEqual(nextCursorEmission(null, { x: 42, y: -7 }), { x: 42, y: -7 });
  });

  it('rien si la position est inchangée depuis le dernier envoi effectif', () => {
    const last = { x: 10, y: 20 };
    assert.equal(nextCursorEmission(last, { x: 10, y: 20 }), null);
  });

  it('émis dès qu\u2019un des deux axes bouge — delta depuis l\u2019envoi précédent', () => {
    assert.deepEqual(nextCursorEmission({ x: 10, y: 20 }, { x: 10, y: 21 }), { x: 10, y: 21 });
  });

  it('position non numérique : jamais émise', () => {
    assert.equal(nextCursorEmission(null, { x: Number.NaN, y: 3 }), null);
    assert.equal(nextCursorEmission({ x: 1, y: 1 }, { x: 2, y: Number.POSITIVE_INFINITY }), null);
  });
});

describe('présence E03/S2 — agrégat receveur (REQ-10b/REQ-10c)', () => {
  const ligneA = { userId: 7, pseudo: 'alice', colorIndex: 7, x: 5, y: 6 };

  it('l\u2019agrégat remplace intégralement l\u2019état et horodate chaque réception', () => {
    const premier = replaceCursors(new Map(), [ligneA], 1000);
    assert.equal(premier.size, 1);
    assert.deepEqual({ ...premier.get(7)!.row }, ligneA);
    assert.equal(premier.get(7)!.seenAt, 1000);

    // Remplacement complet : une ligne absente du second agrégat quitte l\u2019état (pas de merge incrémental).
    const deuxieme = replaceCursors(premier, [{ ...ligneA, x: 9 }, { userId: 8, pseudo: 'bob', colorIndex: 8, x: 1, y: 2 }], 1500);
    assert.equal(deuxieme.size, 2);
    assert.deepEqual({ x: deuxieme.get(7)!.row.x }, { x: 9 });

    const vide = replaceCursors(deuxieme, [], 1600); // levée explicite (re-flush d\u2019un départ).
    assert.equal(vide.size, 0);
  });

  it('les lignes malformées sont ignorées — jamais d\u2019état corrompu', () => {
    const etat = replaceCursors(new Map(), [ligneA], 0);
    const filtre = replaceCursors(
      etat,
      [
        ligneA,
        { pseudo: 'sans-id', x: 1, y: 2 }, // userId absent.
        { userId: 9, pseudo: 'bob', x: 'abc', y: 2 }, // x non numérique.
        { userId: 10, pseudo: 'carole', x: 3 }, // y absent.
        null,
      ],
      10,
    );
    assert.deepEqual(Array.from(filtre.keys()), [7]); // seule la ligne valide survit.

    const casse = replaceCursors(etat, 'pas-un-tableau' as never, 20);
    assert.equal(casse.size, 0); // users absent/malformé : état vidé, rien de peint.
  });

  it('couleur d\u2019avatar : teinte affectée pour un index valide (REQ-10c)', () => {
    for (let i = 0; i < CURSOR_COLORS.length; i += 1) assert.equal(cursorColorFor(i), CURSOR_COLORS[i]);
  });

  it('couleur d\u2019avatar : hors palette → repli index 0 déterministe', () => {
    const repli = CURSOR_COLORS[0];
    assert.equal(cursorColorFor(CURSOR_COLORS.length), repli);
    assert.equal(cursorColorFor(-3), repli);
    assert.equal(cursorColorFor('deux' as never), repli);
    assert.equal(cursorColorFor(undefined), repli);
  });

  it('palette pinée à 20 teintes — la taille pince le userId mod n du serveur (AD-6)', () => {
    // Dérive client↔serveur impossible : realtime.ts importe CURSOR_COLORS de CE module ; ce test échoue
    // dès qu\u2019une teinte est ajoutée/retirée sans replanifier l\u2019affectation déterministe.
    assert.equal(CURSOR_COLORS.length, 20);
    // Teintes vives et distinguables : toutes hexadécimales 6 chiffres, deux ensembles distincts entre elles.
    for (const couleur of CURSOR_COLORS) assert.match(couleur, /^#[0-9A-F]{6}$/);
    assert.equal(new Set(CURSOR_COLORS).size, 20);
  });
});

describe('présence E03/S2 — registre receveur des emplacements réservés (REQ-12a/b, revue n°8)', () => {
  it('edit.reserved fait apparaître l\u2019anneau nommé ; le doublon du même détenteur ne re-rend pas', () => {
    const annonce = { type: 'edit.reserved', elementId: 'e1', pseudo: 'alice' };
    const avec = applyPresenceReservation({}, annonce);
    assert.deepEqual(avec, { e1: 'alice' });
    // Idempotence : la même annonce deux fois laisse l\u2019état RÉFÉRENTIELLEMENT intact (pas de re-render utile).
    assert.equal(applyPresenceReservation(avec, annonce), avec);
  });

  it('edit.released retire la puce — suppression idempotente si l\u2019id est déjà parti (REQ-12b)', () => {
    const registre = { e1: 'alice', e2: 'bob' };
    const leve = applyPresenceReservation(registre, { type: 'edit.released', elementId: 'e1', byPseudo: 'alice' });
    assert.deepEqual(leve, { e2: 'bob' });
    // Doublon (libération ET coupure INV-1c peuvent se succéder) : no-op référentiel.
    assert.equal(applyPresenceReservation(leve, { type: 'edit.released', elementId: 'e1', byPseudo: 'alice' }), leve);
  });

  it('motifs hors contrat ou elementId absent : état intact', () => {
    const registre = { e1: 'alice' };
    assert.equal(applyPresenceReservation(registre, { type: 'edit.released' }), registre);
    assert.equal(applyPresenceReservation(registre, { type: 'drag.frame', elementId: 42 }), registre);
  });

  it('purgeReservedIds nettoie l\u2019emplacement supprimé et ignore les ids inconnus (resource.changed deleted)', () => {
    const registre = { e1: 'alice', e2: 'bob' };
    assert.deepEqual(purgeReservedIds(registre, new Set(['e1'])), { e2: 'bob' });
    // Aucun id présent : état retourné RÉFÉRENTIELLEMENT tel quel — re-nettoyage idempotent sans copie.
    const intact = purgeReservedIds(registre, new Set(['absent']));
    assert.equal(intact, registre);
  });
});

describe('présence E03/S2 — contraste AA de la pastille pseudo (revue n°4)', () => {
  /** Ratio WCAG indépendant du module testé — vérification croisée, pas un doublon de logique. */
  function ratioContraste(a: string, b: string): number {
    const lum = (hex: string) => {
      const f = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
      const [r, g, bl] = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(bl);
    };
    const [high, low] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (high + 0.05) / (low + 0.05);
  }

  it('chaque teinte de la palette reçoit un premier plan >= 4,5:1 avec sa pastille', () => {
    for (const couleur of CURSOR_COLORS) {
      const premierPlan = cursorLabelForeground(couleur);
      assert.ok(
        ratioContraste(couleur, premierPlan) >= 4.5,
        `${couleur} → ${premierPlan} : ratio ${ratioContraste(couleur, premierPlan).toFixed(2)} sous AA`,
      );
    }
  });

  it('les teintes claires basculent sur un premier plan sombre, les sombres gardent le blanc', () => {
    assert.equal(cursorLabelForeground('#F2CE0D'), '#000000'); // jaune clair : blanc ~1.5:1 et charbon < noir au meilleur ratio.
    assert.equal(cursorLabelForeground('#7D11D4'), '#FFFFFF'); // violet sombre : blanc à ~7:1.
    assert.equal(cursorLabelForeground('#EF1C06'), '#000000'); // mi-teinte rouge : NI blanc (4.3) NI charbon (4.0) — seul le noir pur passe AA.
  });
});

describe('présence E03/S2 — lissage client des curseurs (revue fluide, contrat AD-6 inchangé)', () => {
  it('converge vers la cible en monotone et se YOKE exactement sous le seuil de pose', () => {
    const target = { x: 100, y: -50 };
    let pos = { x: 0, y: 0 };
    for (let frame = 0; frame < 200; frame += 1) {
      const before = pos;
      pos = stepToward(pos, target, 16); // frame ~60 fps.
      assert.ok(Math.abs(pos.x - before.x) <= Math.abs(target.x - before.x), 'jamais de dépassement');
    }
    assert.deepEqual(pos, target); // la pose exacte arrive avant la fin des 200 frames.
    assert.equal(CURSOR_SNAP_PX < 1, true);
  });

  it('dt <= 0 : no-op — deux événements dans la même frame ne font pas sauter le curseur', () => {
    const pos = { x: 3, y: 4 };
    assert.equal(stepToward(pos, { x: 9, y: 9 }, 0), pos);
    assert.equal(stepToward(pos, { x: 9, y: 9 }, -5), pos);
  });

  it('un grand dt (onglet revenu au premier plan) atteint la cible en un pas — jamais de rattrapage accéléré', () => {
    const arrived = stepToward({ x: 0, y: 0 }, { x: 500, y: 500 }, 10_000);
    assert.deepEqual(arrived, { x: 500, y: 500 });
  });

  it('un gap sous le seuil de pose est résorbé d\u2019un coup — pas d\u2019oscillation infinie autour du point', () => {
    assert.deepEqual(stepToward({ x: 10, y: 10 }, { x: 10.3, y: 9.8 }, 16), { x: 10.3, y: 9.8 });
    assert.ok(CURSOR_LERP_TAU_MS > 0);
  });
});

/**
 * Story « voir qui est connecté dans la barre » — initiales des pastilles du roster `presence.roster` :
 * déterministes, safe unicode, repli nommé « ? ». Doctrine pure du module : testable hors DOM.
 */
describe('présence story « roster » — initiales des pastilles', () => {
  it('multi-mots : premières lettres des deux premiers mots en caps (« Marie Curie » → MC)', () => {
    assert.equal(memberInitials('Marie Curie'), 'MC');
    // Trois mots et plus : seuls les DEUX premiers comptent — pas de troisième lettre.
    assert.equal(memberInitials('Marie Ann Curie'), 'MA');
  });

  it('mono-mot : une seule lettre (« marie » → M)', () => {
    assert.equal(memberInitials('marie'), 'M');
    assert.equal(memberInitials('ALICE'), 'A'); // déjà en caps : inchangée.
  });

  it('casse accentuée et unicode basique : la lettre capitale est conservée, Array.from safe', () => {
    assert.equal(memberInitials('émile Zola'), 'ÉZ'); // minuscule accentuée → capitelle accentuée.
    assert.equal(memberInitials('Anaïs Dupont'), 'AD');
    assert.equal(memberInitials('Léon B.'), 'LB'); // ponctuation collée au mot : elle n'entame pas l'initiale.
  });

  it('vide ou blanc : repli nommé « ? » — jamais de pastille muette', () => {
    assert.equal(memberInitials(''), '?');
    assert.equal(memberInitials('   '), '?'); // espaces seuls : trim + filtrage des mots vides.
  });

  it('déterminisme : même pseudo → mêmes initiales, appel après appel', () => {
    for (const pseudo of ['Marie Curie', 'marie', '', 'émile Zola']) {
      assert.equal(memberInitials(pseudo), memberInitials(pseudo));
    }
  });
});

describe('présence E03/S2 — expiration des curseurs (REQ-11)', () => {
  const etatDeux = new Map([
    [1, { row: { userId: 1, pseudo: 'alice', colorIndex: 1, x: 0, y: 0 }, seenAt: 5000 }],
    [2, { row: { userId: 2, pseudo: 'bob', colorIndex: 2, x: 4, y: 4 }, seenAt: 9000 }],
  ]);

  it('la borne est bien 5 s sans rafraîchissement — pas une milliseconde de moins', () => {
    assert.equal(CURSOR_TIMEOUT_MS, 5000); // borne du story, gelée ici.
    const vivants = purgeExpiredCursors(etatDeux, 9999);
    assert.equal(vivants.size, 2); // 4999 ms après alice : encore rendu.
  });

  it('expiré dès exactement 5 s — pas de ghost figé', () => {
    const purges = purgeExpiredCursors(etatDeux, 10_000);
    assert.deepEqual(Array.from(purges.keys()), [2]); // alice atteint >= timeout ; bob reste.
  });

  it('purge idempotente et état vide retourné tel quel', () => {
    const premier = purgeExpiredCursors(etatDeux, 99_999);
    assert.equal(premier.size, 0);
    const deuxieme = purgeExpiredCursors(premier, 100_000); // re-purge : toujours vide, jamais d\u2019erreur.
    assert.equal(deuxieme.size, 0);
    assert.equal(purgeExpiredCursors(new Map(), 0).size, 0);
  });
});