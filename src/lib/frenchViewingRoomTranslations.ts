import type { PublicLanguage } from "./publicLanguage";

/** Static Private Viewing Room interface & proposal copy only. Never pass product, designer, developer, residence or finish names, or prices. */
export const FRENCH_VIEWING_ROOM_TEXT: Record<string, string> = {
  // Routes, headers & access screens
  "This private viewing room is unavailable": "Ce salon de présentation privé n’est pas disponible",
  "Please request a current invitation from your Maison Affluency contact.": "Veuillez demander une invitation en cours de validité auprès de votre contact Maison Affluency.",
  "Select __MA_VALUE_0__": "Sélectionner __MA_VALUE_0__",
  "__MA_VALUE_0__ floor plan": "Plan de __MA_VALUE_0__",
  "__MA_VALUE_0__ editorial collection": "Collection éditoriale __MA_VALUE_0__",
  "That access code is not valid for this viewing room. Check your invitation email or request a new code below.": "Ce code d’accès n’est pas valide pour ce salon de présentation. Vérifiez votre e-mail d’invitation ou demandez un nouveau code ci-dessous.",
  "We couldn’t verify your access code. Please try again or request a new code below.": "Nous n’avons pas pu vérifier votre code d’accès. Veuillez réessayer ou demander un nouveau code ci-dessous.",
  "Enter a valid email address.": "Veuillez saisir une adresse e-mail valide.",
  "Please wait 45 seconds before requesting another access code.": "Veuillez patienter 45 secondes avant de demander un autre code d’accès.",
  "Too many code requests. Please wait a few minutes and try again.": "Trop de demandes de code. Veuillez patienter quelques minutes avant de réessayer.",
  "A fresh 6-digit access code has been generated and sent to __MA_VALUE_0__ if this address is invited. Enter it below within 10 minutes.": "Un nouveau code d’accès à 6 chiffres a été généré et envoyé à __MA_VALUE_0__ si cette adresse est invitée. Saisissez-le ci-dessous dans les 10 minutes.",
  "A 6-digit access code has been generated and sent to __MA_VALUE_0__ if this address is invited. Enter it below within 10 minutes.": "Un code d’accès à 6 chiffres a été généré et envoyé à __MA_VALUE_0__ si cette adresse est invitée. Saisissez-le ci-dessous dans les 10 minutes.",
  "We couldn’t send your access code right now. Please try again.": "Nous n’avons pas pu envoyer votre code d’accès pour le moment. Veuillez réessayer.",
  "Enter the 6-digit access code from your email.": "Saisissez le code d’accès à 6 chiffres reçu par e-mail.",
  "That 6-digit code is incorrect or has expired. Try again or request a fresh code.": "Ce code à 6 chiffres est incorrect ou a expiré. Réessayez ou demandez un nouveau code.",
  "We couldn’t verify that code. Please try again.": "Nous n’avons pas pu vérifier ce code. Veuillez réessayer.",
  "name@example.com": "nom@exemple.com",

  // Collection tier blurbs & cards
  "A considered foundation of signature furnishings, balanced proportions and quietly tactile finishes.": "Une base équilibrée de pièces emblématiques, aux proportions justes et aux finitions délicatement tactiles.",
  "A layered composition of distinctive seating, sculptural tables and richly coordinated materials.": "Une composition nuancée d’assises singulières, de tables sculpturales et de matières richement coordonnées.",
  "An individual expression of the residence, bringing collectible pieces and exceptional finishes into dialogue.": "Une expression singulière de la résidence, faisant dialoguer pièces de collection et finitions d’exception.",
  "Estimated lead time · ": "Délai estimé · ",
  "Estimated lead time · __MA_VALUE_0__": "Délai estimé · __MA_VALUE_0__",

  // Stage 3 selection controls, cards & bottom bar
  "Preparing your collection…": "Préparation de votre collection…",
  "Retrying…": "Nouvelle tentative…",
  "Retry recommendations": "Réessayer les recommandations",
  "Preparing proposal…": "Préparation de la proposition…",
  "Download Locked Proposal": "Télécharger la proposition verrouillée",
  "Review & Lock Proposal": "Vérifier et verrouiller la proposition",
  "Exporting Blender JSON…": "Export du JSON Blender…",
  "Export Blender Scene JSON": "Exporter le JSON de scène Blender",
  "Stage in Visualiser": "Mettre en scène dans le Visualiseur",
  "Room views couldn’t load. Your collection is unchanged.": "Les vues de la pièce n’ont pas pu charger. Votre collection reste inchangée.",
  "Retry Room Views": "Réessayer les vues de la pièce",
  "Recommendations are temporarily unavailable": "Les recommandations sont temporairement indisponibles",
  "Your collection is still here. You can inspect its pieces and selected materials while we reconnect.": "Votre collection reste disponible. Vous pouvez consulter ses pièces et matériaux sélectionnés pendant la reconnexion.",
  " Finish changes and confirmed totals will return when recommendations load.": " Les changements de finitions et les totaux confirmés reviendront dès le chargement des recommandations.",
  "Client editorial collection": "Collection éditoriale client",
  "Residence": "Résidence",
  "Curated __MA_VALUE_0__ Collection · __MA_VALUE_1__ Piece": "Collection __MA_VALUE_0__ sélectionnée · __MA_VALUE_1__ pièce",
  "Curated __MA_VALUE_0__ Collection · __MA_VALUE_1__ Pieces": "Collection __MA_VALUE_0__ sélectionnée · __MA_VALUE_1__ pièces",
  "Materials and finishes for __MA_VALUE_0__": "Matériaux et finitions pour __MA_VALUE_0__",
  "Image pending": "Image en attente",
  "Swap piece — __MA_VALUE_0__": "Remplacer la pièce — __MA_VALUE_0__",
  "SWAP PIECE": "REMPLACER LA PIÈCE",
  "Item price": "Prix de la pièce",
  "Price to be confirmed": "Prix à confirmer",
  "From ": "À partir de ",
  "__MA_VALUE_0__ × __MA_VALUE_1__ each": "__MA_VALUE_0__ × __MA_VALUE_1__ l’unité",
  "Lead time · ": "Délai · ",
  "To be confirmed": "À confirmer",
  "Quantity for __MA_VALUE_0__": "Quantité pour __MA_VALUE_0__",
  "Decrease quantity for __MA_VALUE_0__": "Diminuer la quantité pour __MA_VALUE_0__",
  "Increase quantity for __MA_VALUE_0__": "Augmenter la quantité pour __MA_VALUE_0__",
  "Undo swap — restore __MA_VALUE_0__": "Annuler le remplacement — restaurer __MA_VALUE_0__",
  "Undo Swap": "Annuler le remplacement",
  "Collection Total": "Total de la collection",
  "Awaiting confirmed prices": "En attente des prix confirmés",
  "This shared finish is no longer available. Your collection is unchanged.": "Cette finition partagée n’est plus disponible. Votre collection reste inchangée.",
  "This alternative couldn’t be selected. Your collection is unchanged.": "Cette alternative n’a pas pu être sélectionnée. Votre collection reste inchangée.",
  "Restored __MA_VALUE_0__.": "__MA_VALUE_0__ restauré.",
  "This previous selection is no longer available. Your current piece is unchanged.": "Cette sélection précédente n’est plus disponible. Votre pièce actuelle reste inchangée.",
  "Selection locked · proposal requested and PDF downloaded.": "Sélection verrouillée · proposition demandée et PDF téléchargé.",
  "Selection locked. PDF download failed; please retry.": "Sélection verrouillée. Le téléchargement du PDF a échoué ; veuillez réessayer.",
  "Your proposal couldn’t be locked. Please try again.": "Votre proposition n’a pas pu être verrouillée. Veuillez réessayer.",
  "Blender scene JSON downloaded.": "JSON de scène Blender téléchargé.",
  "Blender scene JSON couldn’t be exported. Please retry.": "Le JSON de scène Blender n’a pas pu être exporté. Veuillez réessayer.",

  // Materials, finishes & alternatives drawer
  "Materials & Finishes Library": "Bibliothèque de matériaux et finitions",
  "Dimensions to be confirmed": "Dimensions à confirmer",
  "3D & Finishes": "3D & Finitions",
  "Materials & Finishes": "Matériaux & Finitions",
  "Size": "Dimension",
  "Sofa size": "Dimension du canapé",
  "Choose exact size": "Choisir la dimension exacte",
  "Original selection": "Sélection initiale",
  "Stone finish": "Finition pierre",
  "Upholstery": "Revêtement",
  "Wood finish": "Finition bois",
  "Frame finish": "Finition de la structure",
  "Frame Finish": "Finition de la structure",
  "Seat Upholstery": "Revêtement d’assise",
  "Backrest Upholstery": "Revêtement de dossier",
  "Seat upholstery": "Revêtement d’assise",
  "Backrest upholstery": "Revêtement de dossier",
  "Backrest leather": "Cuir du dossier",
  "Frame / base": "Structure / piètement",
  "Tabletop": "Plateau",
  "Finish": "Finition",
  "Selected finish": "Finition sélectionnée",
  "Selected stone finish": "Finition pierre sélectionnée",
  "Selected upholstery": "Revêtement sélectionné",
  "Selected wood finish": "Finition bois sélectionnée",
  "Selected frame finish": "Finition structure sélectionnée",
  "Return to selected finishes": "Revenir aux finitions sélectionnées",
  "Loading finishes…": "Chargement des finitions…",
  "Customer's own material": "Tissu fourni par le client (COM)",
  "Customer’s own material": "Tissu fourni par le client (COM)",
  "__MA_VALUE_0__ (colour on request)": "__MA_VALUE_0__ (coloris sur demande)",
  "Fixed": "Fixe",
  "Select Your Upholstery": "Revêtement",
  "Select Your Base Finish": "Finition du piètement",
  "Select Your Top Finish": "Finition du plateau",
  "Select Your Frame Finish": "Finition de la structure",
  "Select Your Wood Finish": "Finition bois",
  "Select Your Stone Finish": "Finition pierre",
  "Select Your Finish": "Finition",
  "Base Finish": "Finition du piètement",
  "Top Finish": "Finition du plateau",
  "Wood Finish": "Finition bois",
  "Stone Finish": "Finition pierre",
  "Additional finishes are being curated for this piece.": "D’autres finitions sont en cours de sélection pour cette pièce.",
  "This piece is presented in its selected finishes.": "Cette pièce est présentée dans ses finitions sélectionnées.",
  "Your current piece and selections are unchanged. Alternatives couldn’t load.": "Votre pièce actuelle et vos sélections restent inchangées. Les alternatives n’ont pas pu charger.",
  "Loading __MA_VALUE_0__ catalogue…": "Chargement du catalogue __MA_VALUE_0__…",
  "matching": "correspondant",
  "__MA_VALUE_0__ · __MA_VALUE_1__ pieces": "__MA_VALUE_0__ · __MA_VALUE_1__ pièces",
  "__MA_VALUE_0__ · __MA_VALUE_1__ piece": "__MA_VALUE_0__ · __MA_VALUE_1__ pièce",
  "Original Piece": "Pièce d’origine",
  "Price difference": "Écart de prix",
  "Same price": "Même prix",
  "Selected": "Sélectionné",
  "Restore Original Piece": "Rétablir la pièce d’origine",
  "Select Alternative": "Choisir cette alternative",
  "Your advisor can confirm pricing and suggest a suitable alternative.": "Votre conseiller peut confirmer le tarif et vous proposer une alternative adaptée.",
  "Your advisor can curate a compatible alternative for this piece.": "Votre conseiller peut sélectionner une alternative compatible pour cette pièce.",
  "UPDATE SELECTION": "METTRE À JOUR LA SÉLECTION",

  // Alternative / quote request form & confirmation
  "Explore the matching collection": "Explorer la collection correspondante",
  "Request confirmation": "Confirmation de demande",
  "Request sent": "Demande envoyée",
  "Your advisor has been notified with the selected piece and your request details.": "Votre conseiller a été informé avec la pièce sélectionnée et les détails de votre demande.",
  "Your request is saved with our advisory team. The direct advisor notification is delayed; the concierge team has received it.": "Votre demande est enregistrée auprès de notre équipe conseil. La notification directe au conseiller est retardée ; l’équipe conciergerie l’a bien reçue.",
  "Piece": "Pièce",
  "Request": "Demande",
  "Reply-to email: __MA_VALUE_0__": "E-mail de réponse : __MA_VALUE_0__",
  "Send another request": "Envoyer une autre demande",
  "Request Alternative / Price Quote": "Demander une alternative / un devis",
  "A different piece, preferred finish, or a price quote…": "Une autre pièce, une finition souhaitée ou un devis…",
  "Your name": "Votre nom",
  "Email": "E-mail",
  "Sending…": "Envoi…",
  "Send Request": "Envoyer la demande",
  "Your request couldn’t be sent. Please retry or email concierge@maisonaffluency.com.": "Votre demande n’a pas pu être envoyée. Veuillez réessayer ou écrire à concierge@maisonaffluency.com.",

  // Proposal confirmation preview modal
  "Locked Proposal Summary": "Récapitulatif de la proposition verrouillée",
  "Proposal Preview": "Aperçu de la proposition",
  "__MA_VALUE_0__ Collection": "Collection __MA_VALUE_0__",
  "Selected Collection": "Collection sélectionnée",
  "__MA_VALUE_0__ · __MA_VALUE_1__ · __MA_VALUE_2__ piece": "__MA_VALUE_0__ · __MA_VALUE_1__ · __MA_VALUE_2__ pièce",
  "__MA_VALUE_0__ · __MA_VALUE_1__ · __MA_VALUE_2__ pieces": "__MA_VALUE_0__ · __MA_VALUE_1__ · __MA_VALUE_2__ pièces",
  "Prepared for __MA_VALUE_0__": "Préparé pour __MA_VALUE_0__",
  "Proposal pieces": "Pièces de la proposition",
  "Client name (optional)": "Nom du client (facultatif)",
  "e.g. Mr & Mrs Laurent": "ex. M. et Mme Laurent",
  "Project notes (optional)": "Notes du projet (facultatif)",
  "Delivery timing, preferred tones, or residence notes for the PDF": "Calendrier de livraison, teintes souhaitées ou notes sur la résidence pour le PDF",
  "Quantity · __MA_VALUE_0__": "Quantité · __MA_VALUE_0__",
  " · __MA_VALUE_0__ each": " · __MA_VALUE_0__ l’unité",
  "Swapped from __MA_VALUE_0__": "Remplacé depuis __MA_VALUE_0__",
  "Selected finishes as curated": "Finitions sélectionnées selon la curation",
  "Live Collection Total": "Total actuel de la collection",
  "Preview Collection Total": "Aperçu du total de la collection",
  "Pieces marked “Price to be confirmed” are excluded from the total; your advisor will confirm them separately.": "Les pièces indiquées « Prix à confirmer » ne sont pas incluses dans le total ; votre conseiller vous les confirmera séparément.",
  "Back to Collection": "Retour à la collection",
  "Locking & preparing PDF…": "Verrouillage et préparation du PDF…",
  "Lock & Download Proposal": "Verrouiller et télécharger la proposition",

  // Residence room view, dock, lightbox, schematic, visualization dialog & canvas
  "Residence room view": "Vue de la pièce de la résidence",
  "Room": "Pièce",
  "Entire Collection": "Collection complète",
  "Residence view": "Vue de la résidence",
  "Keyplan": "Plan clé",
  "Room View": "Vue de la pièce",
  "Tap to expand __MA_VALUE_0__": "Appuyer pour agrandir __MA_VALUE_0__",
  "__MA_VALUE_0__ — your selected furniture": "__MA_VALUE_0__ — votre mobilier sélectionné",
  "__MA_VALUE_0__ — empty residence": "__MA_VALUE_0__ — résidence vide",
  "Architectural Keyplan": "Plan clé architectural",
  "Residence 3D rendered floor plan": "Plan 3D de la résidence",
  "3D floor plan pending": "Plan 3D en attente",
  "Residence Floor Plan": "Plan de la résidence",
  "__MA_VALUE_0__ · CAMERA → VIEW DIRECTION": "__MA_VALUE_0__ · CAMÉRA → ANGLE DE VUE",
  "Updated __MA_VALUE_0__ — click Update Room View": "__MA_VALUE_0__ mis à jour — cliquez sur Mettre à jour la vue",
  "Your selected furniture": "Votre mobilier sélectionné",
  "Verified residence visualization": "Visualisation vérifiée de la résidence",
  "Empty __MA_VALUE_0__": "__MA_VALUE_0__ vide",
  "Customize Pieces": "Personnaliser les pièces",
  "Updating Room View…": "Mise à jour de la vue…",
  "Update Room View": "Mettre à jour la vue",
  "Visualize My Selection": "Visualiser ma sélection",
  "Re-rendering exact catalog piece while keeping the rest of the room untouched…": "Nouveau rendu de la pièce exacte du catalogue sans modifier le reste de la pièce…",
  "Updating only the modified piece while keeping the rest of the room identical…": "Mise à jour de la seule pièce modifiée en conservant le reste de la pièce à l’identique…",
  "Staging your selected room pieces…": "Mise en scène des pièces sélectionnées…",
  "Room view already matches your current selection. Swap a piece or change a finish to update.": "La vue de la pièce correspond déjà à votre sélection actuelle. Remplacez une pièce ou modifiez une finition pour la mettre à jour.",
  "The modified piece couldn’t be found in this collection.": "La pièce modifiée est introuvable dans cette collection.",
  "__MA_VALUE_0__: studio photo could not be prepared.": "__MA_VALUE_0__ : la photo studio n’a pas pu être préparée.",
  "Updated only __MA_VALUE_0__ while keeping the rest of the room untouched.": "Seul __MA_VALUE_0__ a été mis à jour en conservant le reste de la pièce intact.",
  "The room view couldn’t be updated. Please retry.": "La vue de la pièce n’a pas pu être mise à jour. Veuillez réessayer.",
  "This collection has no pieces to stage yet.": "Cette collection ne comporte pas encore de pièces à mettre en scène.",
  "None of the active room pieces have a loadable studio photo to visualize.": "Aucune pièce active de la pièce ne dispose d’une photo studio exploitable pour la visualisation.",
  "Staged without __MA_VALUE_0__ — photo could not be loaded.": "Mis en scène sans __MA_VALUE_0__ — la photo n’a pas pu être chargée.",
  "This piece is no longer in the active room.": "Cette pièce ne fait plus partie de la vue active.",
  "Re-rendered __MA_VALUE_0__ with its exact catalog reference.": "Nouveau rendu de __MA_VALUE_0__ effectué avec sa référence exacte du catalogue.",
  "Couldn’t re-render __MA_VALUE_0__. Please retry.": "Impossible de relancer le rendu de __MA_VALUE_0__. Veuillez réessayer.",
  "Curated alternatives for __MA_VALUE_0__": "Alternatives sélectionnées pour __MA_VALUE_0__",
  "CURATED ALTERNATIVES · __MA_VALUE_0__": "ALTERNATIVES SÉLECTIONNÉES · __MA_VALUE_0__",
  "Close curated alternatives": "Fermer les alternatives sélectionnées",
  "Alternatives are temporarily unavailable. Your current selection is unchanged.": "Les alternatives sont temporairement indisponibles. Votre sélection actuelle reste inchangée.",
  "Loading __MA_VALUE_0__ alternatives…": "Chargement des alternatives __MA_VALUE_0__…",
  "compatible": "compatibles",
  "Image": "Image",
  "Price TBC": "Prix à conf.",
  "Original": "Origine",
  "Swap Piece": "Remplacer",
  "Re-rendering…": "Rendu en cours…",
  "Re-render Exact Piece": "Relancer le rendu exact",
  "View __MA_VALUE_0__ details": "Voir les détails de __MA_VALUE_0__",
  "__MA_VALUE_0__ actions": "Actions pour __MA_VALUE_0__",
  "Collection piece": "Pièce de la collection",
  "Close __MA_VALUE_0__ tooltip": "Fermer l’infobulle de __MA_VALUE_0__",
  "Empty residence": "Résidence vide",
  "__MA_VALUE_0__ · Pinch or scroll to zoom · drag to pan": "__MA_VALUE_0__ · Pincer ou défiler pour zoomer · glisser pour déplacer",
  "Zoom out room view": "Dézoomer la vue de la pièce",
  "Zoom in room view": "Zoomer la vue de la pièce",
  "Fit": "Ajuster",
  "Tap a + pin to identify a piece.": "Touchez un repère + pour identifier une pièce.",
  "Use the controls or pinch to inspect the room.": "Utilisez les commandes ou pincez pour inspecter la pièce.",
  "Expand room view": "Agrandir la vue de la pièce",
  "__MA_VALUE_0__ camera sightline floor plan": "Plan d’axe de caméra de __MA_VALUE_0__",
  "__MA_VALUE_0__ camera sightline schematic": "Schéma d’axe de caméra de __MA_VALUE_0__",
  "CAMERA": "CAMÉRA",
  "VIEW DIRECTION": "ANGLE DE VUE",
  "Swap options refresh when this page loads": "Les options de remplacement s’actualisent au chargement de la page",
  "Your advisor chooses which pieces can be swapped. If swapping was enabled for a piece after you opened this room, reload the page to see it. On the published site, recent changes appear after its next republish.": "Votre conseiller détermine les pièces pouvant être remplacées. Si le remplacement a été activé après l’ouverture de ce salon, rechargez la page pour le voir. Sur le site publié, les changements récents apparaissent après la prochaine publication.",
  "Visualize in Your Residence": "Visualiser dans votre résidence",
  "Loading residence views…": "Chargement des vues de la résidence…",
  "Residence views couldn’t load.": "Les vues de la résidence n’ont pas pu charger.",
  "Retry": "Réessayer",
  "Eye-level views are not yet available for this residence.": "Les vues à hauteur d’œil ne sont pas encore disponibles pour cette résidence.",
  "__MA_VALUE_0__ · Empty residence": "__MA_VALUE_0__ · Résidence vide",
  "__MA_VALUE_0__ empty residence": "__MA_VALUE_0__ résidence vide",
  "Your collection": "Votre collection",
  "Your selected furniture staged in your residence": "Votre mobilier sélectionné mis en scène dans votre résidence",
  "Staging your collection…": "Mise en scène de votre collection…",
  "Visualization pending": "Visualisation en attente",
  "Generating visualization…": "Génération de la visualisation…",
  "Regenerate View": "Régénérer la vue",
  "Generate View": "Générer la vue",
  "Attached to Proposal": "Jointe à la proposition",
  "Attach to Final Proposal PDF": "Joindre au PDF final de la proposition",
  "The visualization couldn’t be generated. Please retry.": "La visualisation n’a pas pu être générée. Veuillez réessayer.",
  "Eye-level room viewer": "Visionneuse de la pièce à hauteur d’œil",
  "Loading group __MA_VALUE_0__ of __MA_VALUE_1__ · __MA_VALUE_2__ pieces remaining": "Chargement du groupe __MA_VALUE_0__ sur __MA_VALUE_1__ · __MA_VALUE_2__ pièces restantes",
  "Preparing room…": "Préparation de la pièce…",
  "Furniture dimension checks": "Vérification des dimensions du mobilier",
  "dimensions not recorded; scale unconfirmed.": "dimensions non enregistrées ; échelle non confirmée.",
  "unexpected model dimensions; model withheld.": "dimensions du modèle inattendues ; modèle masqué.",
  "The room couldn’t load. Your selection is unchanged.": "La pièce n’a pas pu charger. Votre sélection reste inchangée.",
  "Retry room view": "Réessayer la vue de la pièce",
  "Living Room": "Salon",
  "Lounge Corner": "Coin salon",
  "Overview": "Vue d’ensemble",
  "Master Bedroom": "Chambre principale",
  "Primary Bedroom": "Chambre principale",
  "Guest Room": "Chambre d’amis",
  "Terrace": "Terrasse",
  "Study": "Bureau",
  "Foyer": "Entrée",
  "Living & Dining": "Salon & salle à manger",
  "Living & Dining Room": "Salon & salle à manger",

  // Shared locked proposal page & proposal PDF
  "Proposal unavailable": "Proposition indisponible",
  "Check your private proposal link or try again.": "Vérifiez votre lien de proposition privé ou réessayez.",
  "Proposal not found": "Proposition introuvable",
  "This proposal link is invalid or no longer available.": "Ce lien de proposition n’est pas valide ou n’est plus disponible.",
  "Proposal PDF downloaded.": "PDF de la proposition téléchargé.",
  "Proposal PDF couldn’t download. Please retry.": "Le PDF de la proposition n’a pas pu être téléchargé. Veuillez réessayer.",
  "Preparing PDF…": "Préparation du PDF…",
  "Download Proposal PDF": "Télécharger le PDF de la proposition",
  "Proposal overview": "Aperçu de la proposition",
  "01 / Private Client Proposal · Locked __MA_VALUE_0__": "01 / Proposition client privée · Verrouillée le __MA_VALUE_0__",
  "Spatial Context": "Contexte spatial",
  "02 / Spatial Context": "02 / Contexte spatial",
  "The residence, considered.": "La résidence, pensée dans le détail.",
  "Residence floor plan to be confirmed": "Plan de la résidence à confirmer",
  "Residence Floor Plan · __MA_VALUE_0__": "Plan de la résidence · __MA_VALUE_0__",
  "__MA_VALUE_0__ collection perspective render": "Rendu en perspective de la collection __MA_VALUE_0__",
  "Collection Perspective Render": "Rendu en perspective de la collection",
  "Interactive 3D Walkthrough": "Visite interactive en 3D",
  "Explore your residence layout and selected finishes interactively in 3D.": "Explorez l’agencement de votre résidence et les finitions sélectionnées de façon interactive en 3D.",
  "Open Interactive Walkthrough": "Ouvrir la visite interactive",
  "Configured Collection Total": "Total de la collection configurée",
  "Estimated Lead Time": "Délai estimé",
  "Configured Collection": "Collection configurée",
  "03 / The Configured Collection": "03 / La collection configurée",
  "Every detail, specified.": "Chaque détail, précisé.",
  "PRIVATE CLIENT PRESENTATION": "PRÉSENTATION CLIENT PRIVÉE",
  "Private Client Proposal": "Proposition client privée",
  "MAISON AFFLUENCY · PRIVATE CLIENT PROPOSAL": "MAISON AFFLUENCY · PROPOSITION CLIENT PRIVÉE",
  "CONFIGURED COLLECTION TOTAL": "TOTAL DE LA COLLECTION CONFIGURÉE",
  "ESTIMATED LEAD TIME": "DÉLAI ESTIMÉ",
  "02 / SPATIAL CONTEXT": "02 / CONTEXTE SPATIAL",
  "03 / THE CONFIGURED COLLECTION": "03 / LA COLLECTION CONFIGURÉE",
  "Executive overview": "Synthèse",
  "PREPARED FOR": "PRÉPARÉ POUR",
  "PROJECT NOTES": "NOTES DU PROJET",
  "INTERACTIVE 3D WALKTHROUGH": "VISITE INTERACTIVE EN 3D",
  "WHITE-GLOVE DELIVERY & INSTALLATION": "LIVRAISON ET INSTALLATION CLÉS EN MAIN",
  "Maison Affluency coordinates procurement, supplier lead times and consolidated delivery, followed by placement and installation in your residence. Final delivery arrangements, installation scope and any associated charges are confirmed with your dedicated advisor.": "Maison Affluency coordonne l’approvisionnement, les délais des fournisseurs et la livraison consolidée, suivis de la mise en place et de l’installation dans votre résidence. Les modalités finales de livraison, le périmètre d’installation et les frais éventuels sont confirmés avec votre conseiller dédié.",
  "Selected materials, dimensions and retail pricing.": "Matériaux sélectionnés, dimensions et prix publics.",
  "Designer to be confirmed": "Designer à confirmer",
  "Selected finish details to be confirmed.": "Détails des finitions sélectionnées à confirmer.",
  "Excludes pieces marked “Price to be confirmed” — your advisor will confirm them separately.": "Hors pièces indiquées « Prix à confirmer » — votre conseiller vous les confirmera séparément.",
  "Floor plan pending": "Plan en attente",

  // Product3DViewer AR errors
  "AR couldn’t open in this browser. Your selected finishes are still visible in 3D. Try again, or open this page in Safari on a compatible iPhone.": "La réalité augmentée n’a pas pu s’ouvrir dans ce navigateur. Vos finitions sélectionnées restent visibles en 3D. Réessayez ou ouvrez cette page dans Safari sur un iPhone compatible.",
  "This finish couldn’t be prepared for AR. Please select it again.": "Cette finition n’a pas pu être préparée pour la réalité augmentée. Veuillez la sélectionner à nouveau.",
};

/** Localize recorded lead-time values ("16 weeks", "12-16 weeks", "To be confirmed") for French display without modifying stored data. */
export function translateViewingRoomLeadTime(language: PublicLanguage, value: string | null | undefined): string {
  const text = value?.trim();
  if (!text) return language === "fr" ? "À confirmer" : language === "zh-CN" ? "待确认" : "To be confirmed";
  if (language === "zh-CN") {
    if (/^to be confirmed$/i.test(text)) return "待确认";
    if (/^in stock$/i.test(text)) return "现货";
    const span = text.match(/^(\d+(?:\s*[-–]\s*\d+)?)\s*(weeks?|days?|months?)$/i);
    if (span?.[1] && span[2]) return `${span[1].replace(/\s*[-–]\s*/, "–")} ${/^w/i.test(span[2]) ? "周" : /^d/i.test(span[2]) ? "天" : "个月"}`;
    return text;
  }
  if (language !== "fr") return text;
  if (/^to be confirmed$/i.test(text)) return "À confirmer";
  if (/^in stock$/i.test(text)) return "En stock";
  const weeks = text.match(/^(\d+(?:\s*[-–]\s*\d+)?)\s*weeks?$/i);
  if (weeks?.[1]) return `${weeks[1]} semaine${weeks[1] === "1" ? "" : "s"}`;
  const days = text.match(/^(\d+(?:\s*[-–]\s*\d+)?)\s*days?$/i);
  if (days?.[1]) return `${days[1]} jour${days[1] === "1" ? "" : "s"}`;
  const months = text.match(/^(\d+(?:\s*[-–]\s*\d+)?)\s*months?$/i);
  if (months?.[1]) return `${months[1]} mois`;
  return text;
}

/** Localize residence bedroom qualifiers ("2 Bed", "3 Bed") in French while keeping area measurements unchanged. */
export function translateViewingRoomSpecs(language: PublicLanguage, specs: string): string {
  if (!specs) return specs;
  if (language === "zh-CN") return specs
    .replace(/\b(\d+)[\s-]*Bed(?:room)?s?\b/gi, "$1 卧室")
    .replace(/^Penthouse\b/, "顶层公寓")
    .replace(/\bSample layout\b/gi, "样板户型")
    .replace(/\bResidence\s+(\d+)\s+reference plan\b/gi, "第 $1 号住宅参考平面图")
    .replace(/\bsq\.?\s*ft\b/gi, "平方英尺")
    ;
  if (language !== "fr") return specs;
  return specs
    .replace(/\b(\d+)\s*Bed(?:room)?s?\b/gi, (_match, count: string) => `${count} chambre${Number(count) > 1 ? "s" : ""}`)
    .replace(/\bSample layout\b/gi, "Plan type")
    .replace(/\bResidence\s+(\d+)\s+reference plan\b/gi, "Plan de référence Résidence $1");
}

/** Localize known finish-axis labels without translating finish names or colourways. */
export function translateViewingRoomFinishLabel(language: PublicLanguage, label: string): string {
  if (language !== "fr") return label;
  if (FRENCH_VIEWING_ROOM_TEXT[label]) return FRENCH_VIEWING_ROOM_TEXT[label];
  const selectFinish = label.match(/^Select (?:Your|The) (.+?) Finish$/i);
  if (selectFinish?.[1]) {
    const inner = FRENCH_VIEWING_ROOM_TEXT[`${selectFinish[1]} Finish`] ?? FRENCH_VIEWING_ROOM_TEXT[selectFinish[1]];
    return inner ? (inner.toLowerCase().startsWith("finition") ? inner : `Finition : ${inner}`) : `Finition ${selectFinish[1].toLowerCase()}`;
  }
  const selectOther = label.match(/^Select (?:Your|The) (.+)$/i);
  if (selectOther?.[1]) return FRENCH_VIEWING_ROOM_TEXT[selectOther[1]] ?? selectOther[1];
  return label;
}

/** Localize the numeric-name fallback produced by proposalSelectedFinishes while leaving real material names untouched. */
export function translateViewingRoomFinishName(language: PublicLanguage, name: string): string {
  if (language !== "fr") return name;
  const numericFallback = name.match(/^Selected (.+) — name to be confirmed$/);
  if (numericFallback?.[1]) {
    const category = numericFallback[1] === "material" ? "matériau" : (FRENCH_VIEWING_ROOM_TEXT[numericFallback[1]] ?? numericFallback[1]);
    return `${category} sélectionné — nom à confirmer`;
  }
  return name;
}