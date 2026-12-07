// Projets publiés par les clients, tels que les pages /galerie et /galerie/<id> les affichent.
//
// Deux chemins mènent ici, et c'est voulu : le serveur rend ces pages lui-même à la demande (elles
// dépendent de la base, elles ne peuvent pas être écrites au build comme les autres) et dépose les
// données dans la page ; le navigateur les reprend telles quelles, sans rappeler l'API. Une visite
// amenée par un moteur de recherche ne coûte donc aucun aller-retour de plus, et Vue retrouve
// exactement le HTML que le serveur a produit.
import { defineStore } from 'pinia';
import { api } from '../api.js';

export const useGalerie = defineStore('galerie', {
  state: () => ({
    liste: null,          // null : pas encore chargée (≠ [] : chargée et vide)
    parId: {},            // uuid -> projet, pour les pages de projet
    absents: [],          // projets demandés et introuvables (retirés par leur auteur, par exemple)
  }),
  actions: {
    async chargerListe() {
      if (this.liste) return this.liste;
      this.liste = await api('GET', '/galerie');
      for (const p of this.liste) this.parId[p.id] = p;
      return this.liste;
    },
    async chargerProjet(id) {
      if (this.parId[id]) return this.parId[id];
      if (this.absents.includes(id)) return null;
      try {
        this.parId[id] = await api('GET', `/galerie/${encodeURIComponent(id)}`);
      } catch {
        this.absents.push(id);
        return null;
      }
      return this.parId[id];
    },
  },
});
