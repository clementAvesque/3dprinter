// Un seul interrupteur pour les mentions qui attendent encore leurs valeurs (SIRET, adresse de
// l'entreprise, médiateur de la consommation).
//
// Elles sont écrites dans les pages, surlignées en jaune, pour qu'un champ vide se voie tout de suite :
// une fausse mention — un SIRET inventé — passerait inaperçue et serait une pratique commerciale
// trompeuse (art. L121-2 du code de la consommation). Tant que la boutique n'a pas ouvert, elles n'ont
// pas à s'afficher pour autant : ce drapeau les masque sans les effacer, et rien n'est perdu.
//
// À remettre à `true` dès qu'il y a quelque chose à renseigner, et à retirer complètement une fois les
// mentions remplies — les passages concernés sont ceux qui portent `v-if="A_COMPLETER"`.
//
// ATTENTION : masquer la mention ne dispense de rien. Le SIRET et l'adresse de l'éditeur sont obligatoires
// dès que le site propose une vente (art. 6-III de la LCEN et art. L221-5 du code de la consommation),
// et le médiateur de la consommation doit être nommé avant la première commande d'un particulier
// (art. L616-1). Ils doivent être renseignés avant d'ouvrir la boutique, pas avant la mise en ligne.
export const A_COMPLETER = false;
