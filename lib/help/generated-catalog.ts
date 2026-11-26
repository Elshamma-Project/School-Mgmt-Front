/* eslint-disable */
/**
 * GÉNÉRÉ — ne pas éditer à la main.
 * Source : docs/rag/*.md
 * Commande : npm run help:sync
 */
import type { HelpArticle } from "@/lib/help/types";

export const HELP_CATALOG: HelpArticle[] = [
  {
    "id": "academic-create",
    "source": "docs/rag/academic-create.md",
    "priority": 55,
    "routes": [
      {
        "path": "/academic/classes/create"
      },
      {
        "path": "/academic/subjects/create"
      },
      {
        "path": "/academic/levels/create"
      },
      {
        "path": "/academic/groups/create"
      },
      {
        "path": "/academic/rooms/create"
      }
    ],
    "title": {
      "fr": "Création académique",
      "en": "Academic create"
    },
    "sections": [
      {
        "heading": {
          "fr": "Création",
          "en": "Create"
        },
        "paragraphs": [
          {
            "fr": "Renseignez les champs obligatoires. Les codes (niveau, matière, groupe) sont stables : évitez de les changer après coup.",
            "en": "Fill required fields. Codes (level, subject, group) are stable — avoid changing them later."
          }
        ],
        "bullets": [
          {
            "fr": "Niveau : code, libellés FR/EN, cycle et section",
            "en": "Level: code, FR/EN labels, cycle and section"
          },
          {
            "fr": "Classe : année scolaire + niveau ; langue des documents",
            "en": "Class: school year + level; document language"
          },
          {
            "fr": "Matière : catalogue bilingue (ACADEMIC ou ACTIVITY)",
            "en": "Subject: bilingual catalogue (ACADEMIC or ACTIVITY)"
          },
          {
            "fr": "Groupe : bloc de sous-total bulletin, ordre d’affichage",
            "en": "Group: report-card subtotal block, display order"
          },
          {
            "fr": "Salle : type et capacité optionnelle",
            "en": "Room: type and optional capacity"
          }
        ]
      }
    ]
  },
  {
    "id": "academic-class-detail",
    "source": "docs/rag/academic-class-detail.md",
    "priority": 50,
    "routes": [
      {
        "path": "/academic/classes/*",
        "excludeLast": [
          "create"
        ]
      }
    ],
    "title": {
      "fr": "Fiche classe",
      "en": "Class detail"
    },
    "sections": [
      {
        "heading": {
          "fr": "Lecture seule",
          "en": "Read-only"
        },
        "paragraphs": [
          {
            "fr": "Sans le droit de gestion de la structure scolaire (Administration / Direction), la fiche est en consultation seule.",
            "en": "Without school-structure management rights (Administration / Director), the record is read-only."
          }
        ]
      },
      {
        "heading": {
          "fr": "Organisation",
          "en": "Organisation"
        },
        "paragraphs": [
          {
            "fr": "Langue des documents, salle principale, professeur principal et barème se règlent ici.",
            "en": "Document language, home room, form teacher and grading scheme are set here."
          }
        ]
      },
      {
        "heading": {
          "fr": "Matières de la classe",
          "en": "Class subjects"
        },
        "paragraphs": [
          {
            "fr": "C’est ici que vous affectez une matière, fixez le coefficient et choisissez l’enseignant (ClassSubject).",
            "en": "This is where you assign a subject, set the coefficient and choose the teacher (ClassSubject)."
          }
        ],
        "bullets": [
          {
            "fr": "Coefficient — poids dans la moyenne",
            "en": "Coefficient — weight in the average"
          },
          {
            "fr": "Enseignant — titulaire pour notes et EDT",
            "en": "Teacher — titular for grades and timetable"
          },
          {
            "fr": "Groupe — sous-total sur le bulletin",
            "en": "Group — report-card subtotal"
          }
        ]
      },
      {
        "heading": {
          "fr": "Élèves de la classe",
          "en": "Class students"
        },
        "paragraphs": [
          {
            "fr": "Inscriptions de l’année scolaire liée à cette classe.",
            "en": "Enrollments for the academic year linked to this class."
          }
        ],
        "bullets": [
          {
            "fr": "Liste paginée (10, 20, 50 ou 100 par page)",
            "en": "Paginated list (10, 20, 50 or 100 per page)"
          },
          {
            "fr": "N° d’ordre, matricule, statut et particularités (redoublant, nouveau)",
            "en": "Roll number, student ID, status and flags (repeater, new)"
          },
          {
            "fr": "Ajouter un élève via recherche nominative, modifier une inscription ou la retirer / la réactiver (Administration / Direction)",
            "en": "Add a student via name search, edit an enrollment or withdraw / reactivate it (Administration / Director)"
          },
          {
            "fr": "N° d’ordre automatique selon l’ordre alphabétique dans la classe",
            "en": "Roll number is automatic by alphabetical order in the class"
          }
        ]
      }
    ]
  },
  {
    "id": "academic-group-detail",
    "source": "docs/rag/academic-group-detail.md",
    "priority": 50,
    "routes": [
      {
        "path": "/academic/groups/*",
        "excludeLast": [
          "create"
        ]
      }
    ],
    "title": {
      "fr": "Fiche groupe",
      "en": "Group detail"
    },
    "sections": [
      {
        "heading": {
          "fr": "Sous-totaux bulletin",
          "en": "Report-card subtotals"
        },
        "paragraphs": [
          {
            "fr": "L’ordre d’affichage contrôle la séquence des groupes sur le PDF. Le rattachement matière ↔ groupe se fait à l’affectation en classe.",
            "en": "Display order controls group sequence on the PDF. Subject ↔ group is set when assigning to a class."
          }
        ]
      }
    ]
  },
  {
    "id": "academic-level-detail",
    "source": "docs/rag/academic-level-detail.md",
    "priority": 50,
    "routes": [
      {
        "path": "/academic/levels/*",
        "excludeLast": [
          "create"
        ]
      }
    ],
    "title": {
      "fr": "Fiche niveau",
      "en": "Level detail"
    },
    "sections": [
      {
        "heading": {
          "fr": "Rôle du niveau",
          "en": "Role of a level"
        },
        "paragraphs": [
          {
            "fr": "Ancre les classes dans le parcours (cycle, section, ordre, niveau suivant, barème par défaut).",
            "en": "Anchors classes in the curriculum (cycle, section, order, next level, default scheme)."
          }
        ]
      }
    ]
  },
  {
    "id": "academic-room-detail",
    "source": "docs/rag/academic-room-detail.md",
    "priority": 50,
    "routes": [
      {
        "path": "/academic/rooms/*",
        "excludeLast": [
          "create"
        ]
      }
    ],
    "title": {
      "fr": "Fiche salle",
      "en": "Room detail"
    },
    "sections": [
      {
        "heading": {
          "fr": "Usage",
          "en": "Usage"
        },
        "paragraphs": [
          {
            "fr": "Type et capacité. Les classes qui utilisent cette salle comme salle principale sont listées. L’EDT pourra y placer des cours.",
            "en": "Type and capacity. Classes using this room as home room are listed. The timetable may schedule lessons here."
          }
        ]
      }
    ]
  },
  {
    "id": "academic-subject-detail",
    "source": "docs/rag/academic-subject-detail.md",
    "priority": 50,
    "routes": [
      {
        "path": "/academic/subjects/*",
        "excludeLast": [
          "create"
        ]
      }
    ],
    "title": {
      "fr": "Fiche matière",
      "en": "Subject detail"
    },
    "sections": [
      {
        "heading": {
          "fr": "Catalogue seulement",
          "en": "Catalogue only"
        },
        "paragraphs": [
          {
            "fr": "Code, libellés FR/EN, abrégés, type et alias EDT. Pas de coefficient ni d’enseignant ici.",
            "en": "Code, FR/EN labels, shorts, kind and timetable alias. No coefficient or teacher here."
          }
        ]
      },
      {
        "heading": {
          "fr": "Affectation aux classes",
          "en": "Assignment to classes"
        },
        "paragraphs": [
          {
            "fr": "Pour attribuer cette matière à un enseignant ou fixer son coefficient, ouvrez la fiche d’une classe puis ajoutez / modifiez la matière dans « Matières de la classe ».",
            "en": "To assign a teacher or set the coefficient for this subject, open a class record then add / edit the subject under “Class subjects”."
          }
        ]
      }
    ]
  },
  {
    "id": "academic-hub",
    "source": "docs/rag/academic-hub.md",
    "priority": 30,
    "routes": [
      {
        "path": "/academic"
      }
    ],
    "title": {
      "fr": "Académique — référentiels",
      "en": "Academic — references"
    },
    "sections": [
      {
        "heading": {
          "fr": "Année scolaire",
          "en": "School year"
        },
        "paragraphs": [
          {
            "fr": "Les classes sont liées à l’année courante ; niveaux, matières et groupes sont permanents.",
            "en": "Classes belong to the current year; levels, subjects and groups are permanent."
          }
        ]
      },
      {
        "heading": {
          "fr": "À quoi sert cette page ?",
          "en": "What is this page for?"
        },
        "paragraphs": [],
        "bullets": [
          {
            "fr": "Classes — année scolaire + niveau",
            "en": "Classes — school year + level"
          },
          {
            "fr": "Matières — catalogue bilingue permanent",
            "en": "Subjects — permanent bilingual catalogue"
          },
          {
            "fr": "Groupes — sous-totaux des bulletins",
            "en": "Groups — report-card subtotals"
          },
          {
            "fr": "Salles — emploi du temps",
            "en": "Rooms — timetable"
          },
          {
            "fr": "Niveaux — parcours pédagogique",
            "en": "Levels — curriculum ladder"
          }
        ]
      },
      {
        "heading": {
          "fr": "Qui peut modifier ?",
          "en": "Who can edit?"
        },
        "paragraphs": [
          {
            "fr": "Créer, modifier et désactiver : Administration et Direction. Les autres rôles consultent en lecture seule.",
            "en": "Create, edit and deactivate: Administration and Director. Other roles are read-only."
          }
        ]
      }
    ]
  },
  {
    "id": "grades",
    "source": "docs/rag/grades.md",
    "priority": 30,
    "routes": [
      {
        "path": "/grades"
      },
      {
        "path": "/grades/**"
      },
      {
        "path": "/sequences"
      },
      {
        "path": "/sequences/**"
      }
    ],
    "title": {
      "fr": "Notes",
      "en": "Grades"
    },
    "sections": [
      {
        "heading": {
          "fr": "Année scolaire",
          "en": "School year"
        },
        "paragraphs": [
          {
            "fr": "Les séquences et barèmes s’inscrivent dans l’année courante. Les classes sont liées à cette année.",
            "en": "Sequences and schemes belong to the current year. Classes are tied to that year."
          }
        ]
      },
      {
        "heading": {
          "fr": "Trimestre actif et ouverture (BR-25)",
          "en": "Active term and opening (BR-25)"
        },
        "paragraphs": [
          {
            "fr": "Chaque séquence (DEV1…DEV6) correspond à une session d’évaluation. L’administration (ou le directeur) ouvre et clôture les sessions.",
            "en": "Each sequence (DEV1…DEV6) is an evaluation session. Administration (or the director) opens and closes sessions."
          }
        ],
        "bullets": [
          {
            "fr": "Au plus **2** séquences peuvent être **ouvertes** en même temps.",
            "en": "At most **2** sequences can be **open** at the same time."
          },
          {
            "fr": "Ces séquences ouvertes appartiennent forcément au **même trimestre** (T1 = séq. 1–2, T2 = 3–4, T3 = 5–6).",
            "en": "Open sequences must belong to the **same term** (T1 = seq. 1–2, T2 = 3–4, T3 = 5–6)."
          },
          {
            "fr": "Il n’y a donc qu’**un trimestre actif** à la fois, paramétré par l’administration — pas un choix libre de l’enseignant.",
            "en": "So there is only **one active term** at a time, set by the administration — not a free teacher choice."
          },
          {
            "fr": "La saisie des notes n’est possible que sur une séquence **ouverte**. Un autre trimestre reste en consultation / fiche de report seulement.",
            "en": "Grade entry is only possible on an **open** sequence. Another term stays view / report-sheet only."
          }
        ]
      },
      {
        "heading": {
          "fr": "Saisie enseignant",
          "en": "Teacher entry"
        },
        "paragraphs": [
          {
            "fr": "Les enseignants saisissent les notes de leurs ClassSubject lorsque la séquence est ouverte.",
            "en": "Teachers enter grades for their ClassSubjects while the sequence is open."
          },
          {
            "fr": "Sur la fiche de report, saisissez **Comp. /20** dans les **cases bleues** (séquence ouverte uniquement). L’enregistrement est **automatique** et la fiche se **régénère** ensuite : **Coef.**, **Note × coef.**, **Rang** et **App.** se recalculent tout seuls (après une courte pause ou en quittant la case — pas de bouton Enregistrer). Une note non saisie reste PENDING, jamais 0.",
            "en": "On the report sheet, enter **Mark /20** in the **blue cells** (open sequence only). Saving is **automatic** and the sheet then **regenerates**: **Coef.**, **weighted mark**, **rank** and **appreciation** recalculate on their own (after a short pause or when leaving the cell — no Save button). An unentered grade stays PENDING, never 0."
          },
          {
            "fr": "Bonus et malus se gèrent via **Bonus / malus** (saisie complète ; même enregistrement automatique ; formule : moyenne + bonus − malus, plafond 20).",
            "en": "Bonus and malus are managed via **Bonus / malus** (full entry; same auto-save; formula: average + bonus − malus, capped at 20)."
          }
        ]
      },
      {
        "heading": {
          "fr": "Fiche de report",
          "en": "Report sheet"
        },
        "paragraphs": [
          {
            "fr": "La fiche de report est un instantané trimestriel. Affichez une séquence à la fois par défaut, ou les deux si besoin. Soumission enseignant → visa Surveillant Général → visa Principal.",
            "en": "The report sheet is a term snapshot. Show one sequence by default, or both if needed. Teacher submit → Supervisor visa → Principal visa."
          },
          {
            "fr": "Le bouton **Actualiser** s’exécute immédiatement (sans confirmation) : il recharge l’effectif (nouveaux élèves ajoutés), recalcule rangs / appréciations **sans effacer** les notes déjà saisies, et **repasse la fiche en brouillon**. **Générer vierge** vide volontairement toutes les cellules de notes.",
            "en": "The **Refresh** button runs immediately (no confirmation): it updates the roster (new students added), recalculates ranks / appreciations **without clearing** existing marks, and **returns the sheet to draft**. **Generate blank** intentionally clears all mark cells."
          },
          {
            "fr": "**Visa enseignant automatique (BR-79)** : lorsqu’un administrateur ou le directeur **clôture** une séquence, toutes les fiches de report du trimestre encore en brouillon (ou rejetées) passent automatiquement en « soumise » — le visa enseignant est posé sans action manuelle. Les fiches déjà visées SG / Principal ne sont pas touchées.",
            "en": "**Automatic teacher visa (BR-79)**: when an administrator or the director **closes** a sequence, every still-draft (or rejected) report sheet for that term is auto-submitted — the teacher visa is stamped without a manual action. Sheets already visaed by Supervisor / Principal are left unchanged."
          },
          {
            "fr": "**Visa Principal (BR-83)** : dès que le Principal (directeur) pose son visa, les visas encore manquants (enseignant et Surveillant Général) sont **complétés automatiquement**. Les trois pastilles « verified » apparaissent alors sur la fiche.",
            "en": "**Principal visa (BR-83)**: as soon as the Principal (director) stamps their visa, any still-missing teacher and Supervisor visas are **completed automatically**. All three verified badges then appear on the sheet."
          },
          {
            "fr": "**Correction après clôture (BR-80)** : une fois la séquence **clôturée**, une colonne **Corr.** apparaît sur la fiche de report. L’enseignant propose une nouvelle Comp./20 avec un **motif** (≥ 15 caractères) et jusqu’à **3 pièces** (JPEG/PNG/WebP/PDF, 5 Mo). La demande reste en attente. **Seul le directeur** (onglet Corrections) peut **approuver** (écrit la note + audit) ou **rejeter** (motif de revue).",
            "en": "**Post-close correction (BR-80)**: once a sequence is **closed**, a **Corr.** column appears on the report sheet. The teacher proposes a new Mark/20 with a **reason** (≥ 15 characters) and up to **3 files** (JPEG/PNG/WebP/PDF, 5 MB). The request stays pending. **Only the director** (Corrections tab) can **approve** (persists the mark + audit) or **reject** (review note)."
          },
          {
            "fr": "Délai indicatif : déposer la fiche dans les **72 h** après la séquence (avertissement seulement tant que le barème ne bloque pas — BR-77).",
            "en": "Indicative deadline: submit the sheet within **72 h** after the sequence (warning only unless the scheme blocks — BR-77)."
          }
        ]
      }
    ]
  },
  {
    "id": "profile",
    "source": "docs/rag/profile.md",
    "priority": 30,
    "routes": [
      {
        "path": "/profile"
      },
      {
        "path": "/profile/**"
      }
    ],
    "title": {
      "fr": "Profil",
      "en": "Profile"
    },
    "sections": [
      {
        "heading": {
          "fr": "Identité",
          "en": "Identity"
        },
        "paragraphs": [
          {
            "fr": "Selon le type de compte, le nom peut être modifiable (personnel) ou protégé (élève / tuteur) car il figure sur les bulletins. Seule l’administration corrige alors les noms. La photo de profil n’apparaît jamais sur les bulletins.",
            "en": "Depending on the account type, the name may be editable (staff) or protected (student / guardian) because it appears on report cards. Only administration can then correct names. The profile photo never appears on report cards."
          }
        ]
      },
      {
        "heading": {
          "fr": "Mot de passe",
          "en": "Password"
        },
        "paragraphs": [
          {
            "fr": "Changez le mot de passe depuis cette page. Respectez la politique de complexité affichée.",
            "en": "Change your password here. Follow the complexity policy shown."
          }
        ]
      },
      {
        "heading": {
          "fr": "Sessions",
          "en": "Sessions"
        },
        "paragraphs": [
          {
            "fr": "Jusqu’à 2 sessions actives par compte. La plus ancienne est révoquée automatiquement si une 3ᵉ connexion réussit. Vous pouvez révoquer un appareil manuellement.",
            "en": "Up to 2 active sessions per account. The oldest is revoked automatically if a 3rd sign-in succeeds. You can revoke a device manually."
          }
        ]
      }
    ]
  },
  {
    "id": "reporting",
    "source": "docs/rag/reporting.md",
    "priority": 30,
    "routes": [
      {
        "path": "/reporting"
      },
      {
        "path": "/reporting/**"
      }
    ],
    "title": {
      "fr": "Bulletins",
      "en": "Report cards"
    },
    "sections": [
      {
        "heading": {
          "fr": "Année scolaire",
          "en": "School year"
        },
        "paragraphs": [
          {
            "fr": "Les modèles et bulletins s’appuient sur l’année courante et les notes de séquence.",
            "en": "Templates and report cards rely on the current year and sequence marks."
          }
        ]
      },
      {
        "heading": {
          "fr": "Génération",
          "en": "Generation"
        },
        "paragraphs": [
          {
            "fr": "Les bulletins se génèrent dans les deux langues ; la langue de la section est prioritaire. Un bulletin tient sur une page A4.",
            "en": "Report cards are produced in both languages; the section language comes first. A report card fits on one A4 page."
          }
        ]
      },
      {
        "heading": {
          "fr": "Aperçu d’un modèle",
          "en": "Template preview"
        },
        "paragraphs": [
          {
            "fr": "Cliquez un modèle (annuel ou trimestriel) pour ouvrir son aperçu A4 (une page) selon la maquette KOBE : en-tête bilingue, tableau des notes, bandeaux et visas. Les données affichées sont des données démo anonymisées. Téléchargez le PDF pour valider le rendu réel.",
            "en": "Click a template (annual or term) to open the A4 one-page preview per the KOBE mockup: bilingual header, marks table, footers and visas. Anonymized demo data is shown. Download the PDF to validate the real render."
          }
        ]
      }
    ]
  },
  {
    "id": "settings",
    "source": "docs/rag/settings.md",
    "priority": 30,
    "routes": [
      {
        "path": "/settings"
      },
      {
        "path": "/settings/**"
      }
    ],
    "title": {
      "fr": "Paramètres",
      "en": "Settings"
    },
    "sections": [
      {
        "heading": {
          "fr": "Qui peut modifier",
          "en": "Who can edit"
        },
        "paragraphs": [
          {
            "fr": "Les paramètres de l’établissement (année, logo, identité, documents) sont consultables par le personnel. Seuls le **directeur** et l’**administration** peuvent les modifier ; les autres rôles sont en lecture seule.",
            "en": "School settings (year, logo, identity, documents) are viewable by staff. Only the **director** and **administration** can edit them; other roles are read-only."
          }
        ]
      },
      {
        "heading": {
          "fr": "Année scolaire",
          "en": "Academic year"
        },
        "paragraphs": [
          {
            "fr": "Une seule année est courante. Changer d’année courante recharge les données de cette année (classes, inscriptions, notes). Sans choix manuel, le système sélectionne l’année opérationnelle (`début ≤ aujourd’hui < fin`). Dès le **dernier jour** (date de fin atteinte), l’année passe automatiquement en **CLOSED** et tout est **verrouillé** pour tout le monde (y compris le directeur) : consultation seule. Vous pouvez créer l’année suivante sans la rendre courante, puis la définir comme courante à la rentrée.",
            "en": "Only one year is current. Switching the current year loads that year’s data (classes, enrollments, grades). Without a manual choice, the system picks the operational year (`start ≤ today < end`). From the **end date** onward the year is automatically **CLOSED** and **locked** for everyone (including the director): read-only. You can create the next year without making it current, then set it current at intake."
          }
        ]
      },
      {
        "heading": {
          "fr": "Logo de l’établissement",
          "en": "School logo"
        },
        "paragraphs": [
          {
            "fr": "Le logo est utilisé dans l’interface (menu), les bulletins, l’emploi du temps et les autres documents. Formats acceptés : JPEG, PNG, WebP ou SVG (max. 2 Mo).",
            "en": "The logo is used in the app UI (sidebar), report cards, timetable and other documents. Accepted formats: JPEG, PNG, WebP or SVG (max 2 MB)."
          }
        ]
      },
      {
        "heading": {
          "fr": "Identité et documents",
          "en": "Identity and documents"
        },
        "paragraphs": [
          {
            "fr": "Sur les bulletins, l’en-tête suit le modèle officiel : colonne **FR** | **logo** | colonne **EN**. Chaque colonne reprend république, devise, ministère, délégations régionale et départementale, puis le nom de l’établissement et la ligne B.P. / téléphone (identité + contact). Renseignez ces textes ici ; le logo se définit dans la section Logo.",
            "en": "On report cards, the header follows the official layout: **FR** column | **logo** | **EN** column. Each column shows republic, motto, ministry, regional and divisional delegations, then the school name and P.O. box / phone line (identity + contact). Edit those texts here; set the logo in the Logo section."
          },
          {
            "fr": "Choisissez aussi le **chef d’établissement** (personnel) : son nom est imprimé sous le titre (« LE PRINCIPAL » / « THE PRINCIPAL ») au bas du bulletin.",
            "en": "Also pick the **head of school** (staff member): their name is printed under the title (“LE PRINCIPAL” / “THE PRINCIPAL”) at the bottom of the report card."
          }
        ]
      },
      {
        "heading": {
          "fr": "Changer d’espace (démo)",
          "en": "Switch workspace (demo)"
        },
        "paragraphs": [
          {
            "fr": "Si votre compte cumule plusieurs rôles, vous pouvez basculer vers l’espace URL du rôle choisi (Administration, Direction, Enseignant…).",
            "en": "If your account has several roles, you can switch to the URL workspace of the chosen role (Administration, Director, Teacher…)."
          }
        ]
      }
    ]
  },
  {
    "id": "staff",
    "source": "docs/rag/staff.md",
    "priority": 30,
    "routes": [
      {
        "path": "/staff"
      },
      {
        "path": "/staff/**"
      }
    ],
    "title": {
      "fr": "Personnel",
      "en": "Staff"
    },
    "sections": [
      {
        "heading": {
          "fr": "Fiche personnel",
          "en": "Staff record"
        },
        "paragraphs": [
          {
            "fr": "Identité, contact, numéro RH et dernière connexion.",
            "en": "Identity, contact, HR number and last login."
          }
        ]
      },
      {
        "heading": {
          "fr": "Création et compte de connexion",
          "en": "Creation and login account"
        },
        "paragraphs": [
          {
            "fr": "À la création, une option « Créer un compte de connexion » (activée par défaut) provisionne un UserAccount lié à la fiche. L’e-mail devient l’identifiant. Un mot de passe temporaire commun est attribué ; le changement est obligatoire à la première connexion. L’envoi du mot de passe par e-mail arrivera plus tard — notez-le à la création.",
            "en": "On create, “Create a login account” (on by default) provisions a UserAccount linked to the staff record. Email becomes the username. A shared temporary password is assigned; change is required on first login. Email delivery comes later — note the password at creation time."
          },
          {
            "fr": "Les fiches issues de l’EDT (sans compte) : sur la fiche, bouton **Créer l’accès** → saisir l’e-mail réel → compte activé (Q-60). L’e-mail de login ne se change plus ensuite.",
            "en": "Staff from the timetable seed (no account yet): on the profile, **Create login access** → enter the real email → account activated (Q-60). The login email cannot be changed afterwards."
          }
        ]
      },
      {
        "heading": {
          "fr": "Fonctions",
          "en": "Functions"
        },
        "paragraphs": [
          {
            "fr": "Les rôles RH (Enseignant, Secrétaire, Direction…) sont cumulables sur une même fiche. Ce n’est pas la même chose que les rôles de connexion (UserAccount.roles).",
            "en": "HR roles (Teacher, Secretary, Leadership…) can be combined on one record. This is not the same as login roles (UserAccount.roles)."
          }
        ]
      },
      {
        "heading": {
          "fr": "Matières enseignées",
          "en": "Subjects taught"
        },
        "paragraphs": [
          {
            "fr": "Liste issue des affectations ClassSubject où ce membre est enseignant titulaire. Visible surtout pour les fiches avec la fonction Enseignant.",
            "en": "From ClassSubject assignments where this member is the titular teacher. Mainly relevant for Teacher profiles."
          }
        ]
      },
      {
        "heading": {
          "fr": "Classes",
          "en": "Classes"
        },
        "paragraphs": [
          {
            "fr": "Classes où ce membre est enseignant titulaire (via ClassSubject). Visible surtout pour les enseignants.",
            "en": "Classes where this member is the titular teacher (via ClassSubject). Mainly for teachers."
          }
        ]
      }
    ]
  },
  {
    "id": "students",
    "source": "docs/rag/students.md",
    "priority": 30,
    "routes": [
      {
        "path": "/students"
      },
      {
        "path": "/students/**"
      }
    ],
    "title": {
      "fr": "Élèves",
      "en": "Students"
    },
    "sections": [
      {
        "heading": {
          "fr": "Année scolaire",
          "en": "School year"
        },
        "paragraphs": [
          {
            "fr": "Les inscriptions et classes sont liées à l’année courante.",
            "en": "Enrollments and classes belong to the current year."
          }
        ]
      },
      {
        "heading": {
          "fr": "Données mineurs",
          "en": "Minors’ data"
        },
        "paragraphs": [
          {
            "fr": "Aucune donnée réelle d’élève dans les logs. Les corrections d’identité se font via l’administration.",
            "en": "No real student data in logs. Identity corrections go through administration."
          }
        ]
      }
    ]
  },
  {
    "id": "timetable",
    "source": "docs/rag/timetable.md",
    "priority": 30,
    "routes": [
      {
        "path": "/timetable"
      },
      {
        "path": "/timetable/**"
      }
    ],
    "title": {
      "fr": "Emploi du temps",
      "en": "Timetable"
    },
    "sections": [
      {
        "heading": {
          "fr": "Année scolaire",
          "en": "School year"
        },
        "paragraphs": [
          {
            "fr": "L’EDT s’appuie sur les classes, salles et matières de classe (`ClassSubject`) de l’année courante. C’est une **semaine type** valable toute l’année (pas un calendrier semaine par semaine).",
            "en": "The timetable uses classes, rooms and class subjects of the current year. It is a **typical week** for the whole year (not a week-by-week calendar)."
          }
        ]
      },
      {
        "heading": {
          "fr": "Qui voit quoi",
          "en": "Who sees what"
        },
        "paragraphs": [],
        "bullets": [
          {
            "fr": "**Administration / directeur** : édition, publication, conflits, demandes de créneau, PDF.",
            "en": "**Administration / director**: edit, publish, conflicts, slot-change requests, PDF."
          },
          {
            "fr": "**Surveillant général** : consultation (édition seulement si l’école l’a autorisée).",
            "en": "**Supervisor (SG)**: read-only (edit only if the school enabled it)."
          },
          {
            "fr": "**Enseignant** : ses cours + vue générale ; peut **demander une modification** sur ses cases publiées.",
            "en": "**Teacher**: own lessons + general view; can **request a change** on published slots."
          },
          {
            "fr": "**Parent / élève** : consultation de la classe concernée + vue générale + PDF.",
            "en": "**Parent / student**: class view + general view + PDF."
          }
        ]
      },
      {
        "heading": {
          "fr": "Publication",
          "en": "Publication"
        },
        "paragraphs": [
          {
            "fr": "Quand l’administration **publie** (ou republicie) l’emploi du temps, **tous** les comptes scolaires reçoivent une notification. Le bouton « Ouvrir » mène à la page EDT de votre espace.",
            "en": "When administration **publishes** (or re-publishes) the timetable, **every** school account gets a notification. “Open” goes to the timetable page of your workspace."
          }
        ]
      },
      {
        "heading": {
          "fr": "Nouvelle classe après publication",
          "en": "New class after publication"
        },
        "paragraphs": [
          {
            "fr": "Si une **nouvelle classe** est ajoutée alors que l’EDT est déjà publié et qu’elle n’a encore **aucun cours**, l’administration (et le directeur) reçoivent une alerte « EDT à mettre à jour ». Ils créent une révision, saisissent les créneaux, puis republient — et tout le monde est alors notifié.",
            "en": "If a **new class** is added while the timetable is already published and it still has **no lessons**, administration (and the director) get a “Timetable update needed” alert. They revise, add slots, then publish again — and everyone is notified."
          }
        ]
      },
      {
        "heading": {
          "fr": "Grille et examens",
          "en": "Grid and exams"
        },
        "paragraphs": [
          {
            "fr": "L’onglet **Grille** permet de modifier périodes, pauses et horaires. L’onglet **Examens** affiche les dates de composition des séquences (même données que Notes / Séquences) ; toute modification notifie tous les utilisateurs.",
            "en": "The **Grid** tab edits periods, breaks and times. The **Exams** tab shows sequence exam dates (same data as Grades / Sequences); any change notifies all users."
          }
        ]
      },
      {
        "heading": {
          "fr": "Mise en page PDF",
          "en": "PDF layout"
        },
        "paragraphs": [
          {
            "fr": "Une page **A4 paysage** par classe — jamais de deuxième page.",
            "en": "One **A4 landscape** page per class — never a second page."
          }
        ]
      },
      {
        "heading": {
          "fr": "Demande de modification (enseignant)",
          "en": "Request a change (teacher)"
        },
        "paragraphs": [
          {
            "fr": "Sur une de vos cases publiées : ouvrez le détail puis **Demander une modification**. Indiquez un motif (au moins 15 caractères). L’administration ou le directeur valide ou refuse (BR-67).",
            "en": "On one of your published slots: open the detail, then **Request a change**. Give a reason (at least 15 characters). Administration or the director approves or rejects (BR-67)."
          }
        ]
      },
      {
        "heading": {
          "fr": "Conflits (administration)",
          "en": "Conflicts (administration)"
        },
        "paragraphs": [
          {
            "fr": "Dans l’onglet **Conflits**, cliquez une ligne pour ouvrir la case dans l’éditeur.",
            "en": "In the **Conflicts** tab, click a row to open the slot in the editor."
          }
        ],
        "bullets": [
          {
            "fr": "**TEACHER_OVERLAP** (même enseignant sur plusieurs classes) : **Lier en séance commune** ou **Lier automatiquement**.",
            "en": "**TEACHER_OVERLAP** (same teacher across classes): **Link as joint session** or **Link automatically**."
          },
          {
            "fr": "**CLASS_OVERLAP** / **ROOM_OVERLAP** : bloquants — à corriger avant publication.",
            "en": "**CLASS_OVERLAP** / **ROOM_OVERLAP**: blocking — fix before publish."
          },
          {
            "fr": "**HOURS_MISMATCH** : avertissement (volume EDT ≠ heures hebdomadaires de la matière).",
            "en": "**HOURS_MISMATCH**: warning (scheduled periods ≠ weekly hours)."
          }
        ]
      },
      {
        "heading": {
          "fr": "Options LV2 et samedi",
          "en": "LV2 options and Saturday"
        },
        "paragraphs": [
          {
            "fr": "Les options parallèles (ALL / ESP) partagent le même créneau avec des codes d’option distincts. Les cours du samedi utilisent des **heures libres** (hors grille lun–ven).",
            "en": "Parallel options (ALL / ESP) share a slot with distinct option codes. Saturday lessons use **custom times** (outside the Mon–Fri grid)."
          }
        ]
      }
    ]
  },
  {
    "id": "notifications",
    "source": "docs/rag/notifications.md",
    "priority": 25,
    "routes": [
      {
        "path": "/notifications"
      },
      {
        "path": "/notifications/**"
      }
    ],
    "title": {
      "fr": "Notifications",
      "en": "Notifications"
    },
    "sections": [
      {
        "heading": {
          "fr": "À propos",
          "en": "About"
        },
        "paragraphs": [
          {
            "fr": "Canal officiel de l’établissement : alertes, accusés de réception et signalements.",
            "en": "Official school channel: alerts, acknowledgements and reports."
          }
        ]
      },
      {
        "heading": {
          "fr": "Canal professionnel",
          "en": "Professional channel"
        },
        "paragraphs": [
          {
            "fr": "Espace professionnel uniquement. Pas de discussion entre enseignants. Les signalements partent vers l’administration ou la direction, avec suivi et accusé de réception.",
            "en": "Professional space only. No teacher-to-teacher chat. Reports go to administration or the director, with tracking and acknowledgement."
          },
          {
            "fr": "La page Notifications est le **canal officiel** de l’établissement. Il n’y a **pas de discussion** entre enseignants, ni de messagerie libre.",
            "en": "The Notifications page is the school’s **official channel**. There is **no teacher-to-teacher chat** and no free messaging."
          }
        ]
      },
      {
        "heading": {
          "fr": "Clôture de séquence (BR-81)",
          "en": "Sequence close (BR-81)"
        },
        "paragraphs": [
          {
            "fr": "Quand l’administration ou le directeur **clôture** une séquence, chaque enseignant titulaire concerné reçoit une notification bilingue. **Ouvrir** le message le marque lu et pose l’**accusé de réception** pour l’expéditeur. Vous pouvez le remettre **non lu** pour vous (relecture) : l’accusé reste.",
            "en": "When administration or the director **closes** a sequence, each concerned assigned teacher gets a bilingual notification. **Opening** the message marks it read and records the **acknowledgement** for the sender. You may mark it **unread** for yourself (to re-read later); the acknowledgement stays."
          }
        ]
      },
      {
        "heading": {
          "fr": "Signalements (BR-82)",
          "en": "Reports (BR-82)"
        },
        "paragraphs": [
          {
            "fr": "Un enseignant peut **signaler** une erreur de données, un problème de notes, une information manquante ou un souci d’accès. L’administration / direction **accuse réception** puis **clôture**. Pas de réponses en chaîne : un seul message officiel, suivi par statut.",
            "en": "A teacher can **report** a data error, grade issue, missing information or access problem. Administration / director **acknowledge** then **close**. No reply threads: one official message, tracked by status."
          }
        ]
      },
      {
        "heading": {
          "fr": "Liens et synchronisation",
          "en": "Links and sync"
        },
        "paragraphs": [
          {
            "fr": "Chaque notification peut porter un **lien métier** (deep link) : clôture → fiches enseignant (`/teacher/grades?term=…`), correction à revoir → `/director/sequences?tab=corrections`, fiche rejetée → matière concernée, signalement → onglet Signalements. Ouvrir le message le marque lu (et pose l’accusé si requis) ; le bouton d’action suit le lien dans l’espace de votre rôle.",
            "en": "Each notification may carry a **deep link**: sequence close → teacher grades (`/teacher/grades?term=…`), correction review → `/director/sequences?tab=corrections`, rejected sheet → the related subject, staff report → Signals tab. Opening the message marks it read (and acknowledges when required); the action button follows the link in your role workspace."
          }
        ]
      },
      {
        "heading": {
          "fr": "Cloche",
          "en": "Bell"
        },
        "paragraphs": [
          {
            "fr": "Le badge dans l’en-tête indique le nombre de notifications non lues. Depuis la cloche, un clic ouvre la notification dans la boîte (`?open=`).",
            "en": "The header badge shows the unread notification count. From the bell, a click opens the notification in the inbox (`?open=`)."
          }
        ]
      }
    ]
  },
  {
    "id": "home",
    "source": "docs/rag/home.md",
    "priority": 20,
    "routes": [
      {
        "path": "/"
      }
    ],
    "title": {
      "fr": "Accueil",
      "en": "Home"
    },
    "sections": [
      {
        "heading": {
          "fr": "Tableau de bord",
          "en": "Dashboard"
        },
        "paragraphs": [
          {
            "fr": "L’accueil appelle `GET /api/v1/dashboard/summary` (module portal) : un seul agrégat adapté au rôle.",
            "en": "Home calls `GET /api/v1/dashboard/summary` (portal module): one role-aware aggregate."
          },
          {
            "fr": "Blocs possibles : indicateurs (élèves, inscrits, personnel, séquences, fiches, corrections, notifications), répartition des séquences, progression de saisie, file des fiches de report, effectifs par cycle, échéances de saisie, charge enseignant (affectations / heures), activité récente et raccourcis modules.",
            "en": "Possible blocks: indicators (students, enrolled, staff, sequences, sheets, corrections, notifications), sequence breakdown, entry progress, report-sheet queue, headcount by cycle, entry deadlines, teacher workload, recent activity and module shortcuts."
          },
          {
            "fr": "Les pastilles d’attention signalent ce qui attend une action (visa, correction, échéance, non lues).",
            "en": "Attention chips highlight what needs action (visa, correction, deadline, unread)."
          },
          {
            "fr": "En mode démo, le badge Démo reste visible ; aucune donnée réelle d’élève n’est inventée.",
            "en": "In demo mode, the Demo badge stays visible; no real student data is invented."
          }
        ]
      }
    ]
  },
  {
    "id": "fallback",
    "source": "docs/rag/fallback.md",
    "priority": 0,
    "routes": [
      {
        "path": "/**"
      }
    ],
    "title": {
      "fr": "Aide Bee SM",
      "en": "Bee SM help"
    },
    "sections": [
      {
        "heading": {
          "fr": "Menu d’aide",
          "en": "Help menu"
        },
        "paragraphs": [
          {
            "fr": "Le bouton ? affiche l’aide de la page en cours. Les consignes métier sont centralisées ici plutôt que sous chaque bloc de l’interface.",
            "en": "The ? button shows help for the current page. Business guidance lives here instead of under every UI block."
          }
        ]
      }
    ]
  }
];

