import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { boardKeyAction, captureIds, commitGroupDrag, normalizeRect, planGroupDrag, rectsIntersect, selectAllIds, toggleId, type Rect } from '../src/selection';

/**
 * REQ-01 → REQ-06 — calculs de la multi-sélection (le rendu navigateur est vérifié
 * par le test manuel documenté dans docs/manual-tests.md ; ici on prouve la logique).
 */

function box(id: string, x: number, y: number, w = 20, h = 20): Rect & { id: string } {
  return { id, x, y, w, h };
}

describe('Multi-sélection — marquee, bascule, sélection totale', () => {
  it('REQ-01 : normalizeRect ordonne les coins quelle que soit la direction du geste', () => {
    const rect = normalizeRect({ x: 300, y: 400 }, { x: 100, y: 200 }); // drag vers le haut-gauche
    assert.deepEqual(rect, { x: 100, y: 200, w: 200, h: 200 });

    const reversed = normalizeRect({ x: 100, y: 200 }, { x: 300, y: 400 });
    assert.deepEqual(reversed, rect); // invariant de sens : même rectangle
  });

  it('REQ-02 « traversé ou contenu » : capture intersection non vide seulement', () => {
    const marquee: Rect = { x: 100, y: 100, w: 100, h: 100 };
    assert.ok(rectsIntersect(marquee, box('contenu', 120, 120)), 'entièrement contenu → capturé');
    assert.ok(rectsIntersect(marquee, box('traverse-haut-gauche', 50, 50, 80, 80)), 'traversé par un coin (emprise 50–130) → capturé');
    assert.ok(rectsIntersect(marquee, box('traverse-large', 80, 150, 200, 10)), 'bande plus large que le rectangle qui la traverse → captée');
    assert.ok(!rectsIntersect(marquee, box('loin', 500, 500)), 'hors du rectangle → non capté');
    // Intervalles fermés : un simple effleurement de bord compte comme « traversé ».
    assert.ok(rectsIntersect(marquee, box('bord', 200, 150, 10, 10)), 'bord touchant → capturé');

    const captured = captureIds(
      [box('a', 120, 120), box('b', 90, 90), box('c', 500, 500), box('d', 300, 80)],
      marquee,
    );
    assert.deepEqual([...captured].sort(), ['a', 'b']);
  });

  it('REQ-02 : chaque axe de rectsIntersect est discriminé — strictement hors à gauche/droite/haut/bas (revue VG-1)', () => {
    // Les cas négatifs existants ne rejetaient que la clause « droite » ; supprimer une autre
    // clause doit faire échouer AUSSI ce test, pas rester vert.
    const marquee: Rect = { x: 100, y: 100, w: 100, h: 100 };
    assert.ok(!rectsIntersect(marquee, box('gauche', 50, 120, 49, 20)), 'emprise 50–99 < 100 → strictement à gauche, non capté');
    assert.ok(!rectsIntersect(marquee, box('droite', 201, 120, 20, 20)), 'démarre à 201 > 200 → strictement à droite, non capté');
    assert.ok(!rectsIntersect(marquee, box('haut', 120, 50, 20, 49)), 'emprise y 50–99 < 100 → strictement au-dessus, non capté');
    assert.ok(!rectsIntersect(marquee, box('bas', 120, 201, 20, 20)), 'démarre à y=201 > 200 → strictement en dessous, non capté');
  });

  it('REQ-02 (Verify OKR-2) : demi-grille hebdo — la moitié tracée est captée, l’autre non', () => {
    // Grille 4×2 d'éléments de 100×80 ; le marquee couvre les 3 premières colonnes.
    const grid = [0, 1, 2, 3].flatMap((col) => [0, 1].map((row) => box(`c${col}r${row}`, col * 100, row * 80, 100, 80)));
    const half: Rect = { x: -50, y: -50, w: 349, h: 300 }; // bord droit à x=299 : colonnes 0–2 capturées, colonne 3 (x≥300) hors rectangle
    const captured = captureIds(grid, half);
    assert.equal(captured.size, 6, 'les 6 éléments des 3 premières colonnes sont sélectionnés');
    assert.ok(!captured.has('c3r0') && !captured.has('c3r1'), 'la 4e colonne reste hors sélection');
  });

  it('REQ-03 : Maj+clic bascule un élément seul, le reste intact', () => {
    const base = new Set(['a', 'b']);
    const added = toggleId(base, 'c');
    assert.deepEqual([...added].sort(), ['a', 'b', 'c'], "Maj+clic ajoute l'élément");
    assert.deepEqual([...base].sort(), ['a', 'b'], "la sélection d'origine n'est pas mutée");

    const removed = toggleId(added, 'b');
    assert.deepEqual([...removed].sort(), ['a', 'c'], "Maj+clic retire l'élément déjà sélectionné");

    assert.equal(toggleId(new Set(['x']), 'y').has('y'), true); // cas unité seul
  });

  it('REQ-05 : Ctrl+A — tout sélectionner inclut les ids verrouillés (revue VG-4)', () => {
    // La pure reçoit de vraies formes d'éléments (pas des ids déjà projetés) : le test porte
    // désormais sur lockLevel présent, comme le board réel.
    const elements = [
      { id: 'a', lockLevel: 'none' },
      { id: 'b', lockLevel: 'simple' },
      { id: 'c', lockLevel: 'protected' },
    ];
    assert.deepEqual([...selectAllIds(elements)].sort(), ['a', 'b', 'c'], 'verrous compris — la sélection est toujours autorisée');
  });

  it('REQ-05 / REQ-06 : décisions clavier du board (hors zone de saisie)', () => {
    // Échap vide la sélection, panneau/outils fermés par ailleurs côté vue.
    assert.equal(boardKeyAction({ key: 'Escape', ctrlOrMeta: false, inField: false, selectionSize: 0 }), 'clear-selection');
    // Ctrl+A (ou Cmd+A sur Mac) hors champ → tout sélectionner ; dans un INPUT/TEXTAREA
    // le Ctrl+A natif du champ (tout sélectionner comme texte) est préservé.
    assert.equal(boardKeyAction({ key: 'a', ctrlOrMeta: true, inField: false, selectionSize: 0 }), 'select-all');
    assert.equal(boardKeyAction({ key: 'A', ctrlOrMeta: false, inField: true, selectionSize: 0 }), null);
    assert.equal(boardKeyAction({ key: 'a', ctrlOrMeta: true, inField: true, selectionSize: 3 }), null);
    // Aucun autre évènement ne déclenche d'action board.
    assert.equal(boardKeyAction({ key: 'b', ctrlOrMeta: false, inField: false, selectionSize: 1 }), null);
  });

  it('VG-2 : chaque garde du pur clavier est discriminée isolément', () => {
    // « a » SEUL hors champ ne sélectionne jamais tout — retirer `ctrlOrMeta &&` ferait passer
    // toute la suite sans ce cas.
    assert.equal(boardKeyAction({ key: 'a', ctrlOrMeta: false, inField: false, selectionSize: 0 }), null);
    // Verr. Maj / CapsLock : Ctrl+A majuscule fonctionne aussi (couvre `.toLowerCase()`).
    assert.equal(boardKeyAction({ key: 'A', ctrlOrMeta: true, inField: false, selectionSize: 0 }), 'select-all');
    // EDGE-9 : Ctrl/Meta+Suppr = raccourci natif préservé, aucune action board.
    assert.equal(boardKeyAction({ key: 'Delete', ctrlOrMeta: true, inField: false, selectionSize: 1 }), null);
  });

  it('Never « pas de suppression groupée au clavier » : Suppr n agit que sur une sélection unitaire (revue VG-1)', () => {
    // Exactement un élément → la garde autorise la suppression clavier.
    assert.equal(boardKeyAction({ key: 'Delete', ctrlOrMeta: false, inField: false, selectionSize: 1 }), 'delete-selection');
    // Multi-sélection ≥ 2 → AUCUNE action (contrainte Never) : pas de suppression silencieuse du premier id.
    assert.equal(boardKeyAction({ key: 'Delete', ctrlOrMeta: false, inField: false, selectionSize: 2 }), null);
    assert.equal(boardKeyAction({ key: 'Delete', ctrlOrMeta: false, inField: false, selectionSize: 20 }), null);
    // Aucune sélection → rien à supprimer.
    assert.equal(boardKeyAction({ key: 'Delete', ctrlOrMeta: false, inField: false, selectionSize: 0 }), null);
    // Dans un INPUT/TEXTAREA le comportement natif du champ est préservé (même en mono).
    assert.equal(boardKeyAction({ key: 'Delete', ctrlOrMeta: false, inField: true, selectionSize: 1 }), null);
  });

  it('REQ-04 / ELN-1 élargi : commitGroupDrag stoppe au premier refus ; persisted = préfixe patché (revue VG-2, ADV-1)', async () => {
    const entries = [
      { id: 'a', startX: 0, startY: 0 },
      { id: 'b', startX: 10, startY: 0 },
      { id: 'c', startX: 20, startY: 5 },
    ];
    const attempted: string[] = [];
    const result = await commitGroupDrag(entries, 3, -2, async (id) => {
      attempted.push(id);
      return id !== 'b'; // refus serveur sur le deuxième élément
    });
    assert.equal(result.ok, false, 'premier refus → la séquence échoue');
    assert.deepEqual(attempted, ['a', 'b'], "'c' n'est PAS tenté après le refus sur 'b'");
    assert.equal(result.persisted, 1, "'a' persisté avant le refus ; 'b' et 'c' jamais au serveur → la vue les remet localement (ELN-1 hors ligne)");
  });

  it('REQ-04 : commitGroupDrag patche chaque élément avec départ + décalage unique partagé, ok si tous persistés', async () => {
    const entries = [
      { id: 'a', startX: 0, startY: 0 },
      { id: 'b', startX: 10, startY: 5 },
    ];
    const positions = new Map<string, { x: number; y: number }>();
    const result = await commitGroupDrag(entries, -7, 4, async (id, position) => {
      positions.set(id, position);
      return true;
    });
    assert.equal(result.ok, true);
    assert.equal(result.persisted, entries.length, 'tous les éléments sont au serveur');
    // Décalage unique partagé → alignement exact garanti quel que soit le départ (REQ-04).
    assert.deepEqual(positions.get('a'), { x: -7, y: 4 });
    assert.deepEqual(positions.get('b'), { x: 3, y: 9 });
  });

  it('REQ-04 / décision 2026-12-08 : planGroupDrag — seuls les déverrouillés avancent, verrous cités au toast (revue VG-3)', () => {
    const elements = [
      { id: 'libre-a', x: 10.4, y: -2.6, lockLevel: 'none' },
      { id: 'protege-alice', x: 50, y: 50, lockLevel: 'protected', lockedBy: 'alice' },
      { id: 'simple-bob', x: 80.2, y: 0, lockLevel: 'simple', lockedBy: 'bob' },
    ];
    const plan = planGroupDrag(elements, new Set(['libre-a', 'protege-alice', 'simple-bob']));
    // Positions de départ ENTIÈRES même après posage flottant (REQ-04 « positions monde entières », revue ADV-7/EDGE-11).
    assert.deepEqual(plan.moving, [{ id: 'libre-a', startX: 10, startY: -3 }], 'seul le déverrouillé avance ; départ arrondi');
    assert.equal(
      plan.lockNote,
      'Élément(s) verrouillé(s) par alice, bob — laissé(s) en place pendant le déplacement.',
      'toast nommé agrégeant les poseurs (décision 2026-12-08)',
    );
  });

  it('REQ-04 : planGroupDrag — groupe 100 % libre sans toast ; verrou anonyme repli « — » ; poseur dédupliqué', () => {
    const free = planGroupDrag([{ id: 'a', x: 1.2, y: 2.8, lockLevel: 'none' }], new Set(['a']));
    assert.equal(free.lockNote, null, 'aucun verrou dans le geste → aucun toast mémorisé');
    assert.deepEqual(free.moving, [{ id: 'a', startX: 1, startY: 3 }]);

    const anonymous = planGroupDrag(
      [
        { id: 'x', x: 0, y: 0, lockLevel: 'simple' }, // pas de lockedBy → repli « — » (INV-2)
        { id: 'y', x: 5, y: 5, lockLevel: 'none' },
      ],
      new Set(['x', 'y']),
    );
    assert.equal(anonymous.lockNote, 'Élément(s) verrouillé(s) par — — laissé(s) en place pendant le déplacement.');

    const dedup = planGroupDrag(
      [
        { id: 'p1', x: 0, y: 0, lockLevel: 'protected', lockedBy: 'alice' },
        { id: 'p2', x: 9, y: 9, lockLevel: 'protected', lockedBy: 'alice' },
        { id: 'f', x: 3, y: 3, lockLevel: 'none' },
      ],
      new Set(['p1', 'p2', 'f']),
    );
    assert.equal(
      dedup.lockNote,
      'Élément(s) verrouillé(s) par alice — laissé(s) en place pendant le déplacement.',
      'un poseur cité une seule fois',
    );
  });

  it('REQ-05 : les ids hors board sont ignorés par le plan de drag', () => {
    const plan = planGroupDrag([{ id: 'a', x: 1, y: 1, lockLevel: 'none' }], new Set(['a', 'fantome']));
    assert.deepEqual(plan.moving, [{ id: 'a', startX: 1, startY: 1 }]);
  });
});

/** S4 (REQ-09..REQ-12) — tool-rail : armement clavier V/T/R/O/D comme Miro. Le rendu du rail et
 *  les posages persistants suivent la doctrine navigateur manuel de docs/manual-tests.md (section Tool-rail). */
describe('S4 tool-rail — raccourcis d armement V/T/R/O/D', () => {
  const base = { ctrlOrMeta: false, inField: false, selectionSize: 0 };

  it('REQ-11 : chaque touche arme son outil', () => {
    assert.deepEqual(boardKeyAction({ ...base, key: 'v' }), { arm: 'select' });
    assert.deepEqual(boardKeyAction({ ...base, key: 't' }), { arm: 'text' });
    assert.deepEqual(boardKeyAction({ ...base, key: 'r' }), { arm: 'rectangle' });
    assert.deepEqual(boardKeyAction({ ...base, key: 'o' }), { arm: 'ellipse' });
    assert.deepEqual(boardKeyAction({ ...base, key: 'd' }), { arm: 'diamond' });
  });

  it('REQ-11 : Maj/CapsLock (lettre majuscule) arme aussi — `.toLowerCase()` couvert', () => {
    assert.deepEqual(boardKeyAction({ ...base, key: 'V' }), { arm: 'select' });
    assert.deepEqual(boardKeyAction({ ...base, key: 'D' }), { arm: 'diamond' });
  });

  it('REQ-11 : jamais dans une zone de saisie — la frappe native du champ est préservée', () => {
    for (const key of ['v', 't', 'r', 'o', 'd']) {
      assert.equal(boardKeyAction({ ...base, inField: true, key }), null, `« ${key} » dans un champ n arme aucun outil`);
    }
  });

  it('REQ-11 : jamais avec Ctrl/Meta/Alt maintenu — raccourcis navigateur/système préservés', () => {
    // Ctrl+T (nouvel onglet), Ctrl+D (favori), AltGr des claviers FR : aucune détournement possible.
    for (const key of ['v', 't', 'r', 'o', 'd']) {
      assert.equal(boardKeyAction({ ...base, ctrlOrMeta: true, key }), null);
      assert.equal(boardKeyAction({ ...base, alt: true, key }), null);
    }
    // Sans modificateur, une autre lettre ne déclenche toujours aucune action.
    assert.equal(boardKeyAction({ ...base, key: 'b' }), null);
  });

  it('non-régression : les actions existantes gardent leur forme et leur garde', () => {
    // Ctrl+A hors champ → select-all ; « a » seul ne déclenche pas l armement (aucune touche V/T/R/O/D).
    assert.equal(boardKeyAction({ ...base, key: 'a', ctrlOrMeta: true }), 'select-all');
    assert.equal(boardKeyAction({ ...base, key: 'a' }), null);
    // Échap conserve sa priorité sur l'armement (aucune touche d'armement ≠ Escape).
    assert.equal(boardKeyAction({ ...base, key: 'Escape', selectionSize: 2 }), 'clear-selection');
    // Delete ne plante jamais une action d'armement : sa garde unitaire est inchangée.
    assert.equal(boardKeyAction({ ...base, key: 'Delete', selectionSize: 1 }), 'delete-selection');
  });
});
