# -*- coding: utf-8 -*-
"""Prépare les photos des pièces réellement imprimées pour le site.

    python scripts/photos.py [dossier-des-originaux]

Prend les photos telles qu'elles sortent d'un appareil ou d'un téléphone et en produit, dans
public/photos/, deux largeurs en WebP (800 et 1600 px) que le site sert selon l'écran. Le nom du
fichier d'origine donne le nom de la photo : « couches.jpg » devient la photo « couches », celle que
src/contenu/photos.js décrit et que les pages réclament.

Trois choses qu'il fait et qui comptent :

  * il applique l'orientation EXIF puis **efface toutes les métadonnées**. Une photo de téléphone
    porte le plus souvent les coordonnées GPS de l'endroit où elle a été prise — ici, l'atelier,
    c'est-à-dire un domicile. Les publier serait difficile à rattraper : elles sont enlevées ;
  * il n'agrandit jamais une image : une photo de 900 px de large donne un fichier 800 et pas de
    1600, et une photo de 600 px donne un seul fichier, « -600 ». Chaque nom porte la largeur
    vraie du fichier, parce que c'est ce nombre que le site annonce au navigateur ;
  * il écrit les dimensions réelles dans src/contenu/photos-tailles.js, que le composant Photo.vue
    pose sur la balise <img>. Sans elles, la page saute au moment où l'image arrive — c'est le
    « décalage de mise en page » que mesure Google (CLS), et il se paie sur le classement.

Les originaux ne sont pas nécessaires au site : seuls les WebP produits ici le sont, et ce sont eux
qu'on versionne. Garde les originaux où tu veux, ils ne servent qu'à refaire les WebP.
"""
import io
import json
import os
import sys

from PIL import Image, ImageOps

ICI = os.path.dirname(os.path.abspath(__file__))
FRONT = os.path.dirname(ICI)
SORTIE = os.path.join(FRONT, 'public', 'photos')
TAILLES_JS = os.path.join(FRONT, 'src', 'contenu', 'photos-tailles.js')

LARGEURS = [800, 1600]
QUALITE = 80
EXTENSIONS = ('.jpg', '.jpeg', '.png', '.webp', '.tif', '.tiff', '.bmp')
NOM_VALIDE = set('abcdefghijklmnopqrstuvwxyz0123456789-')


def nom_de(fichier):
    nom = os.path.splitext(os.path.basename(fichier))[0].lower().replace('_', '-').replace(' ', '-')
    mauvais = sorted(set(nom) - NOM_VALIDE)
    if mauvais:
        raise SystemExit(f"« {fichier} » : le nom ne peut contenir que des lettres sans accent, des "
                         f"chiffres et des tirets (trouvé : {' '.join(mauvais)})")
    return nom


def preparer(chemin, nom):
    """Écrit les WebP de `chemin` dans public/photos/.

    Retourne (largeur, hauteur) de la photo une fois l'orientation appliquée, et la liste des
    largeurs réellement écrites. Le nom du
    fichier porte sa largeur vraie, pas la largeur visée : le site l'annonce dans srcset (« 800w »),
    et le navigateur choisit à partir de ce nombre. L'annoncer faux, c'est lui faire télécharger une
    image pour une place qu'elle ne remplit pas.
    """
    with Image.open(chemin) as src:
        # l'orientation EXIF d'abord : sans elle, une photo prise à la verticale sort couchée
        img = ImageOps.exif_transpose(src)
        img = img.convert('RGB')
        largeur, hauteur = img.size
        produits = []
        for cible in LARGEURS:
            w = min(cible, largeur)           # jamais d'agrandissement : ça n'ajoute aucun détail
            if w in produits:
                continue                      # original plus petit que la cible : déjà écrit
            h = max(1, round(hauteur * w / largeur))
            petite = img.resize((w, h), Image.LANCZOS)
            # pas d'argument exif= ni icc_profile= : rien des métadonnées d'origine ne repart
            petite.save(os.path.join(SORTIE, f'{nom}-{w}.webp'), 'WEBP', quality=QUALITE, method=6)
            produits.append(w)
        return (largeur, hauteur), produits


def main():
    source = sys.argv[1] if len(sys.argv) > 1 else os.path.join(FRONT, 'photos-sources')
    if not os.path.isdir(source):
        raise SystemExit(f"dossier introuvable : {source}\n"
                         f"usage : python scripts/photos.py <dossier-des-originaux>")
    os.makedirs(SORTIE, exist_ok=True)

    originaux = sorted(f for f in os.listdir(source) if f.lower().endswith(EXTENSIONS))
    if not originaux:
        raise SystemExit(f"aucune image dans {source} (extensions acceptées : {', '.join(EXTENSIONS)})")

    tailles = {}
    for fichier in originaux:
        nom = nom_de(fichier)
        (largeur, hauteur), produits = preparer(os.path.join(source, fichier), nom)
        tailles[nom] = {'l': largeur, 'h': hauteur, 'rendus': produits}
        poids = sum(os.path.getsize(os.path.join(SORTIE, f'{nom}-{c}.webp')) for c in produits)
        print(f"  {nom:<24} {largeur}x{hauteur}  ->  {len(produits)} fichier(s), "
              f"{round(poids / 1024)} ko au total")

    entete = (
        "// Dimensions des photos, écrites par scripts/photos.py — NE PAS MODIFIER À LA MAIN.\n"
        "//\n"
        "// « l » et « h » sont celles de la photo, orientation appliquée : c'est le rapport qui compte, il est posé sur la\n"
        "// balise <img> pour que la page ne saute pas quand l'image arrive. « rendus » dit quelles\n"
        "// largeurs existent vraiment dans public/photos/ — une photo d'origine trop petite n'est\n"
        "// jamais agrandie, donc toutes n'ont pas leur version 1600.\n"
        "//\n"
        "// Le texte de chaque photo (alternative, légende) est à côté, dans photos.js, écrit à la main :\n"
        "// une alternative décrit ce qu'on voit, aucun script ne peut l'inventer.\n")
    with io.open(TAILLES_JS, 'w', encoding='utf-8', newline='\n') as f:
        f.write(entete + 'export const TAILLES = '
                + json.dumps(tailles, indent=2, ensure_ascii=False, sort_keys=True) + ';\n')

    print(f"\n{len(tailles)} photo(s) dans public/photos/, dimensions écrites dans src/contenu/photos-tailles.js")
    print("Déclare le texte de chacune dans src/contenu/photos.js, puis relance « npm run build ».")


if __name__ == '__main__':
    main()
