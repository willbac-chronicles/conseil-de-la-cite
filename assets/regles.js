// Version joueur des règles du Conseil de la Cité, d'après le doc des règles v4 (16 déc. 2026).
// Rien de ce qui est réservé au Gardien des Sceaux : ni matériel, ni points ouverts, ni indices sur un rôle.
// Écrite pour le joueur (tutoiement, ton de la cité), sans consigne d'organisation.
// Chaque fiche : l'essentiel en tête (lu en 10 secondes), le détail dessous, des mots-clés pour la recherche.
window.CDC_REGLES = {
  version: "Règles v4 · 29 déc. 2026",
  fiches: [
    {
      id: "voter",
      titre: "Voter",
      icone: "urne",
      essentiel: "Au signal du Gardien des Sceaux, le scrutin s'ouvre. Tu as <b>2 minutes</b> pour choisir ton candidat à chacun des 3 postes, sur un seul écran. Un seul envoi, <b>définitif</b>.",
      detail: `
        <h4>Le jour du vote</h4>
        <ol>
          <li>Au signal du Gardien, ouvre l'onglet <b>Voter</b>.</li>
          <li>L'écran a 3 sections : Trésorier, Commandant des armées, Maître des Cérémonies.</li>
          <li>Choisis un candidat dans chaque section. Rien ne t'oblige à rester fidèle à un seul camp.</li>
          <li>Appuie sur <b>Envoyer mon vote</b>, puis confirme. Tu ne peux plus changer d'avis.</li>
        </ol>
        <h4>Tes voix</h4>
        <p>Tu votes avec toutes tes voix : <b>1 + l'influence des biens</b> que tu possèdes au moment du vote. L'appli les compte pour toi, d'après le registre du Gardien. Ton nombre de voix ne s'affiche nulle part.</p>
        <h4>Cas particuliers</h4>
        <ul>
          <li><b>Vote délégué</b> : si tu as payé un contrat de ralliement, une section de plus apparaît pour le poste du contrat, avec les voix du rallié. Le rallié ne vote que pour les deux autres postes.</li>
          <li><b>Si tu es désargenté·e</b> : tu ne votes plus.</li>
          <li><b>Charme</b> (magie des fées) : pour un poste, les voix d'un joueur peuvent compter double.</li>
          <li><b>Pas de téléphone ou plus de batterie</b> : va voir le Gardien, il recueille ton vote.</li>
        </ul>
        <h4>Résultat</h4>
        <p>Le Gardien proclame les 3 élus : à chaque poste, celui qui réunit le plus de voix l'emporte. Le résultat reste secret jusqu'à la proclamation.</p>
        <p><b>Égalité</b> : chaque ex aequo a 30 secondes pour convaincre, puis le Conseil tranche à main levée, une personne, une voix.</p>`,
      voirAussi: ["voix", "candidature", "ralliement", "greffe"],
      motsCles: "vote voter élection élire urne bulletin chrono minute poste postes résultat égalité ex aequo main levée trésorier commandant cérémonies"
    },
    {
      id: "voix",
      titre: "Mes biens et mes voix",
      icone: "sceau",
      essentiel: "Tes voix = <b>1 + l'influence de tes biens</b>. Bien mineur : 0 voix, notable : +1, majeur : +2. C'est la <b>carte titre en main</b> qui fait foi.",
      detail: `
        <table>
          <tr><th>Bien</th><th>Exemple</th><th>Valeur indicative</th><th>Influence</th></tr>
          <tr><td>Mineur</td><td>outils, bijoux, bibelots</td><td>2 à 4 po</td><td>0 voix</td></tr>
          <tr><td>Notable</td><td>boutique, atelier, troupeau</td><td>5 à 8 po</td><td>+1 voix</td></tr>
          <tr><td>Majeur</td><td>domaine, manoir, guilde</td><td>10 po et plus</td><td>+2 voix</td></tr>
        </table>
        <ul>
          <li>Chaque bien est une <b>carte titre de propriété</b>, qui porte sa valeur indicative et son influence.</li>
          <li>Un bien appartient à celui qui tient sa carte, pour le vote comme pour ton objectif de fin de partie. Garde tes cartes à l'œil.</li>
          <li>Le Gardien tient le registre de la cité. Ce qui s'est échangé sous le manteau y est inscrit au <b>passage au greffe</b>, avant le vote.</li>
          <li>Ton nombre de voix n'est écrit ni sur ta fiche ni dans l'appli.</li>
        </ul>`,
      voirAussi: ["greffe", "vente", "voter"],
      motsCles: "voix influence bien biens carte titre propriété mineur notable majeur valeur registre combien"
    },
    {
      id: "candidature",
      titre: "Me présenter",
      icone: "couronne",
      essentiel: "Déclare-toi auprès du Gardien pour <b>un seul poste</b> et verse une <b>caution de 5 po</b>, que tu ne reverras pas. Les candidatures sont closes au signal du Gardien, avant les discours.",
      detail: `
        <ul>
          <li>Trois postes : <b>Trésorier</b>, <b>Commandant des armées</b>, <b>Maître des Cérémonies</b>.</li>
          <li>Tu peux te déclarer dès l'ouverture du Conseil.</li>
          <li>Plusieurs membres d'une même faction peuvent briguer le même poste, au risque de partager leurs voix.</li>
          <li>Si tu es assassiné·e, ta candidature tombe avec toi.</li>
          <li><b>Discours</b> après la clôture : 1 minute pour convaincre le Conseil, 30 secondes seulement si plus de 10 candidats se présentent.</li>
        </ul>`,
      voirAussi: ["voter", "deroule"],
      motsCles: "candidat candidature présenter poste caution discours clôture inscrire se présenter"
    },
    {
      id: "vente",
      titre: "Vendre ou acheter un bien",
      icone: "balance",
      essentiel: "Deux voies : l'<b>acte de vente</b> en bonne et due forme (un témoin, un prix au moins égal à la valeur indicative) ou l'affaire <b>sous le manteau</b> (prix libre, aucune garantie).",
      detail: `
        <h4>Acte de vente</h4>
        <ul>
          <li>Un bien contre une somme en po, signé par le vendeur, l'acheteur et un témoin.</li>
          <li><b>Prix minimum garanti</b> : le vendeur reçoit au moins la valeur indicative inscrite sur la carte titre. Le Gardien refuse tout acte à un prix inférieur.</li>
          <li>La carte titre change de mains au dépôt de l'acte auprès du Gardien.</li>
          <li>Un acte enregistré ne peut pas être annulé (seule exception : la magie Mirage).</li>
        </ul>
        <h4>Sous le manteau</h4>
        <ul>
          <li>De la main à la main, sans acte ni témoin, au prix que vous fixez : bradé ou hors de prix.</li>
          <li>Rien n'est enregistré sur le moment et rien ne prouve l'accord : à toi de faire confiance, ou non. La magie Mirage ne peut pas l'annuler.</li>
          <li>C'est la carte titre en main qui fait foi.</li>
          <li>Tout est régularisé au <b>passage au greffe</b>, avant le vote.</li>
        </ul>
        <p>À la <b>fermeture du greffe</b>, plus aucun échange de bien.</p>`,
      voirAussi: ["greffe", "voix", "argent"],
      motsCles: "vendre vente acheter achat acte témoin prix minimum garanti manteau échange troc carte titre"
    },
    {
      id: "greffe",
      titre: "Passage au greffe",
      icone: "plume",
      essentiel: "Le greffe ouvre au signal du Gardien, avec la seconde édition du Whistleling, et ferme à la <b>clôture des candidatures</b>. Si tu as obtenu un bien <b>sous le manteau</b>, présente-toi au Gardien pendant ce temps, carte titre en main.",
      detail: `
        <p>Le Gardien inscrit le bien à ton nom. Tes voix et ton objectif seront comptés d'après ce que tu possèdes vraiment.</p>
        <p><b>À la fermeture du greffe</b>, plus aucun échange de bien ni contrat de ralliement.</p>`,
      voirAussi: ["vente", "voix"],
      motsCles: "greffe registre déclarer déclaration régulariser manteau ouverture fermeture gel ventes gelées"
    },
    {
      id: "ralliement",
      titre: "Contrat de ralliement",
      icone: "poignee",
      essentiel: "Tu achètes la loyauté d'un joueur : il change de <b>faction publique</b>. Le contrat nomme <b>un poste</b> : pour ce poste, c'est toi qui votes avec ses voix. On ne peut être rallié qu'<b>une fois</b>.",
      detail: `
        <ul>
          <li>Tout le monde peut proposer un ralliement. Le contrat signé est déposé auprès du Gardien.</li>
          <li>Le rallié appartient désormais à sa nouvelle faction publique.</li>
          <li><b>Vote délégué</b> : pour le poste nommé, le payeur vote à la place du rallié, avec ses voix. Le rallié garde son vote pour les deux autres postes.</li>
          <li>Si tu as déjà été rallié·e, plus personne ne peut acheter ta loyauté.</li>
          <li><b>Une faction secrète ne s'achète pas</b> : le ralliement ne la change pas.</li>
          <li>À la <b>fermeture du greffe</b>, plus aucun contrat de ralliement.</li>
        </ul>`,
      voirAussi: ["voter", "factions", "fees", "greffe"],
      motsCles: "ralliement rallier rallié changer de camp faction acheter un joueur vote délégué délégation contrat payeur"
    },
    {
      id: "assassinat",
      titre: "Assassinat",
      icone: "dague",
      essentiel: "Remplis un contrat (cible, condition d'exécution) et verse <b>5 po</b> au Gardien. La condition se réalise <b>en public, sans contact physique</b>. La victime est <b>désargentée</b>.",
      detail: `
        <h4>Le contrat</h4>
        <ol>
          <li>Tu remplis le contrat : ta cible et la condition d'exécution. Tu verses 5 po au Gardien.</li>
          <li>Le Gardien valide ta condition : une action réalisable en public, sans contact physique (faire trinquer ta cible, lui faire prononcer un mot…).</li>
          <li>Quand la condition est remplie, glisse-le discrètement au Gardien, qui vérifie.</li>
          <li>L'assassinat est annoncé quelques minutes plus tard : personne ne pourra remonter jusqu'à toi.</li>
        </ol>
        <ul>
          <li>Un seul contrat en cours à la fois.</li>
          <li>Plus aucun assassinat après la <b>fermeture du greffe</b>.</li>
        </ul>
        <h4>Si tu es désargenté·e</h4>
        <ul>
          <li>Ruiné·e et rayé·e des listes de la cité, tu perds ton droit de vote et ta candidature éventuelle.</li>
          <li>Tu restes dans la partie : tu parles, négocies, répands des rumeurs et peux servir de témoin, mais tu n'achètes plus rien.</li>
          <li>Tu gardes la <b>victoire de ta faction</b> : si elle l'emporte, tu l'emportes avec elle.</li>
          <li><b>Vengeance</b> : avant la fermeture du greffe, souffle au Gardien le nom de ton assassin. Si c'est bien ton véritable assassin et qu'il n'est pas élu, tu remportes une victoire personnelle.</li>
          <li><b>Héritage</b> : tu peux léguer 1 ou 2 de tes biens à la personne de ton choix, par l'intermédiaire du Gardien.</li>
          <li>Les biens que tu ne lègues pas sont mis aux enchères par le Gardien.</li>
          <li>Ton argent retourne à la banque.</li>
        </ul>`,
      voirAussi: ["fees", "voter"],
      motsCles: "assassinat assassiner tuer meurtre tueur contrat cible victime mort désargenté désargentée héritage léguer enchères vengeance venger"
    },
    {
      id: "factions",
      titre: "Factions et victoires",
      icone: "blason",
      essentiel: "Trois factions publiques : <b>Royalistes, Libertaires, Neutres</b>. Ta faction l'emporte si au moins <b>2 sièges</b> reviennent aux siens (les 3 sièges : grande victoire). Tu as aussi ton propre <b>objectif personnel</b>, et être élu·e compte en plus comme une victoire personnelle.",
      detail: `
        <h4>Factions publiques</h4>
        <p>Elle est écrite sur ta fiche. À toi de l'afficher ou de la taire.</p>
        <p>Victoire : au moins <b>2 sièges</b> occupés par des membres de la faction (faction réelle). <b>Grande victoire</b> : les 3 sièges.</p>
        <h4>Factions secrètes</h4>
        <p>Certains servent en secret une autre cause. Ils gardent leur faction publique comme couverture : méfie-toi des apparences.</p>
        <p>Chaque mercenaire et chaque fée trouve dans sa bourse le <b>mot de reconnaissance</b> de sa faction.</p>
        <table>
          <tr><th>Faction</th><th>Victoire</th><th>Particularité</th></tr>
          <tr><td>Mercenaires</td><td>Au moins 2 des 3 sièges occupés par des mercenaires</td><td>Caisse noire de 10 po en plus de leur fortune</td></tr>
          <tr><td>Fées</td><td>Les 3 sièges vont à 1 Royaliste, 1 Libertaire et 1 Neutre (faction réelle)</td><td>Une magie à usage unique par fée</td></tr>
        </table>
        <h4>Faction réelle</h4>
        <ul>
          <li>C'est ta faction secrète si tu en as une, sinon ta faction publique (éventuellement changée par un ralliement).</li>
          <li>Un mercenaire ou une fée élu ne compte ni comme royaliste, ni comme libertaire, ni comme neutre.</li>
          <li><b>Une faction secrète ne change jamais.</b></li>
        </ul>
        <h4>Victoire personnelle</h4>
        <p>Être <b>élu·e</b> compte en plus comme une victoire personnelle. Chaque élu reçoit une <b>prime de 5 po</b>, versée par le Gardien à la proclamation, avant la vérification des objectifs : elle compte pour ton objectif personnel (finir avec une certaine somme, par exemple).</p>
        <p>Ta fiche te donne un objectif personnel (posséder un bien, finir avec une certaine somme, faire élire quelqu'un…). À la fin, le Gardien révèle qui a réussi.</p>
        <p>Ton <b>bien à obtenir</b> ne compte que si tu le possèdes <b>à la fin de la partie</b> : l'avoir eu puis revendu ou perdu ne suffit pas.</p>`,
      voirAussi: ["fees", "ralliement", "voix"],
      motsCles: "faction factions royaliste royalistes libertaire libertaires neutre neutres mercenaire mercenaires fée fées secrète réelle victoire gagner objectif personnel siège sièges élu mot de reconnaissance"
    },
    {
      id: "fees",
      titre: "Magies des fées",
      icone: "etoile",
      essentiel: "Chaque fée dispose d'<b>une</b> magie, utilisable <b>une seule fois</b>. Si c'est ton cas, glisse-le discrètement au Gardien au moment de l'utiliser.",
      detail: `
        <table>
          <tr><th>Magie</th><th>Effet</th></tr>
          <tr><td>Bouclier</td><td>Annule un contrat d'assassinat visant la fée ou un joueur choisi, avant son exécution</td></tr>
          <tr><td>Clairvoyance</td><td>Le Gardien révèle en privé à la fée la faction réelle d'un joueur</td></tr>
          <tr><td>Charme</td><td>Pour le vote d'un poste, les voix d'un joueur choisi comptent double</td></tr>
          <tr><td>Silence</td><td>Un candidat perd son discours</td></tr>
          <tr><td>Mirage</td><td>Annule un acte de vente ou un contrat de ralliement au moment de son dépôt</td></tr>
        </table>
        <p><b>Jusqu'à quand ?</b> Une magie s'utilise jusqu'à la <b>fermeture du greffe</b>. Deux exceptions : <b>Silence</b> s'utilise jusqu'au discours du candidat visé, et <b>Charme</b> jusqu'au vote.</p>`,
      voirAussi: ["factions", "assassinat", "voter"],
      motsCles: "fée fées magie magies sort bouclier clairvoyance charme silence mirage protéger annuler quand jusqu'à fermeture greffe"
    },
    {
      id: "argent",
      titre: "Argent et pots-de-vin",
      icone: "piece",
      essentiel: "Les pièces d'or sont bien réelles et le Gardien tient la banque. Les <b>pots-de-vin sont permis</b> : l'or passe de main en main, sans contrat.",
      detail: `
        <table>
          <tr><th>Classe</th><th>Fortune de départ</th></tr>
          <tr><td>Pauvre</td><td>5 po</td></tr>
          <tr><td>Modeste</td><td>10 po</td></tr>
          <tr><td>Aisée</td><td>15 po</td></tr>
          <tr><td>Mercenaire</td><td>Fortune de sa couverture + 10 po de caisse noire</td></tr>
        </table>
        <p>Une promesse de vote achetée n'engage que l'honneur de celui qui la vend. À toi de juger qui en a.</p>`,
      voirAussi: ["vente", "candidature"],
      motsCles: "argent pièce pièces po or fortune banque riche pauvre pot-de-vin pots-de-vin corruption payer acheter un vote"
    },
    {
      id: "deroule",
      titre: "Déroulé de la soirée",
      icone: "sablier",
      essentiel: "Intrigues libres, puis <b>clôture des candidatures</b> et discours, <b>vote</b> des 3 postes et <b>proclamation</b> des élus. Chaque étape s'ouvre au signal du Gardien.",
      detail: "__DEROULE__",
      voirAussi: ["evenements", "candidature", "voter"],
      motsCles: "déroulé programme horaire heure planning soirée quand étape fin ordre"
    },
    {
      id: "evenements",
      titre: "Événements",
      icone: "journal",
      essentiel: "Deux éditions du <b>Whistleling</b> et un <b>concours d'éloquence</b>, dont le vainqueur empoche <b>8 po</b>.",
      detail: `
        <ul>
          <li><b>Publication du Whistleling</b> : le journal qu'attend toute la haute société, qui propage les dernières rumeurs et les potins de la cité. Tout n'y est pas vrai, mais tout le monde le lit.</li>
          <li><b>Concours d'éloquence</b> : des joutes oratoires sur les sujets les plus inattendus. C'est l'assemblée qui désigne le vainqueur, par ses applaudissements.</li>
        </ul>`,
      voirAussi: ["deroule"],
      motsCles: "événement événements whistleling whistledown journal potin potins rumeur rumeurs éloquence concours joute applaudimètre"
    },
    {
      id: "principe",
      titre: "Le jeu en bref",
      icone: "rose",
      essentiel: "La cité renouvelle son Conseil : <b>3 postes</b> à pourvoir. Tout le monde vote, chacun peut se présenter. Promesses, pots-de-vin et coups bas sont permis.",
      detail: `
        <ul>
          <li>Ta <b>fiche de personnage</b>, glissée dans ta bourse dès ton arrivée, te dit qui tu es : métier, classe, fortune, biens, faction publique, peut-être une faction secrète, le bien que tu convoites, ton objectif personnel et, pour certains, un atout.</li>
          <li>Le <b>Gardien des Sceaux</b> veille sur le Conseil sans en être membre et ne vote pas. Il tient la banque, enregistre les contrats, conduit le scrutin et tranche les litiges.</li>
          <li>Tout contrat se dépose auprès du Gardien. Une fois enregistré, il ne peut plus être annulé (seule exception : la magie Mirage).</li>
        </ul>`,
      voirAussi: ["factions", "voter", "deroule"],
      motsCles: "principe règle règles but histoire conseil gardien sceaux meneur fiche personnage atout contrat"
    }
  ],
  // Déroulé du mar. 5 janv. 2027 (heure de Paris).
  date: "2027-01-05",
  deroule: [
    ["19:00", "Accueil : tu reçois ta bourse, tu découvres ta fiche et tu te connectes au compagnon"],
    ["19:30", "Ouverture du Conseil, lancement de la partie et présentation des règles"],
    ["19:40", "Intrigues libres : négociations, ventes, contrats, candidatures"],
    ["20:00", "Première édition du Whistleling"],
    ["20:45", "Seconde édition du Whistleling et ouverture du greffe"],
    ["20:55", "Concours d'éloquence"],
    ["21:05", "Clôture des candidatures et fermeture du greffe (plus aucun échange de bien, ralliement, assassinat ni magie, sauf Silence et Charme), puis discours des candidats"],
    ["21:20", "Vote des 3 postes en même temps"],
    ["21:30", "Proclamation des élus et grandes révélations"],
    ["22:00", "Fin de la séance"]
  ]
};
