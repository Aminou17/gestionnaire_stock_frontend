import { Routes } from "@angular/router";

import { accessGuard } from "./core/auth/access.guard";
import { adminGuard } from "./core/auth/admin.guard";
import { authGuard } from "./core/auth/auth.guard";
import { guestGuard } from "./core/auth/guest.guard";
import { ownerGuard } from "./core/auth/owner.guard";
import { moduleGuard, subscriptionGuard } from "./core/modules/module.guard";
import { passwordChangeGuard } from "./core/auth/password-change.guard";
import { shopGuard } from "./core/auth/shop.guard";
import { AuthLayout } from "./features/auth/auth-layout/auth-layout";
import { unsavedChangesGuard } from "./features/settings/unsaved-changes.guard";
import { MainLayout } from "./layout/main-layout/main-layout";
import {
    referrerGuard,
    referrerGuestGuard,
    referrerRulesGuard,
} from "./features/referrer/referrer.guard";

const comingSoon = () => import("./features/coming-soon/coming-soon").then((m) => m.ComingSoon);

// Pages pas encore développées : [chemin, titre, réservée à l'admin]
const upcoming: [string, string, boolean][] = [];

export const routes: Routes = [
    {
        // Visiteur : la page d'accueil ; déjà connecté : directement le tableau de bord
        path: "",
        pathMatch: "full",
        title: "Caissoro · Gérez votre commerce facilement",
        canActivate: [guestGuard],
        loadComponent: () => import("./features/landing/landing").then((m) => m.Landing),
    },
    {
        // FAQ publique : accessible aussi aux personnes connectées depuis le menu Tarifs
        path: "questions",
        title: "Questions fréquentes · Caissoro",
        loadComponent: () => import("./features/landing/landing").then((m) => m.Landing),
    },
    {
        // Le lien reçu par e-mail s'ouvre même si quelqu'un est déjà connecté sur cet appareil
        path: "reset-password",
        component: AuthLayout,
        children: [
            {
                path: "",
                title: "Nouveau mot de passe",
                loadComponent: () =>
                    import("./features/auth/reset-password/reset-password").then(
                        (m) => m.ResetPassword,
                    ),
            },
        ],
    },
    {
        // Pages publiques : visibles avec ou sans session
        path: "tarifs",
        title: "Tarifs · Caissoro",
        loadComponent: () =>
            import("./features/public-pricing/public-pricing").then((m) => m.PublicPricing),
    },
    {
        path: "privacy",
        title: "Politique de confidentialité",
        loadComponent: () => import("./features/legal/privacy/privacy").then((m) => m.Privacy),
    },
    {
        // Présentation du programme partenaire, avant l'inscription
        path: "partenaires",
        title: "Partenariat",
        loadComponent: () =>
            import("./features/referrer/partnership/partnership").then((m) => m.Partnership),
    },
    {
        path: "terms",
        title: "Conditions d'utilisation",
        loadComponent: () => import("./features/legal/terms/terms").then((m) => m.Terms),
    },
    {
        path: "contact",
        title: "Contact",
        loadComponent: () => import("./features/legal/contact/contact").then((m) => m.Contact),
    },
    {
        // Écrire au support sans compte, ou quand l'accès au commerce est fermé
        path: "help",
        component: AuthLayout,
        children: [
            {
                path: "",
                title: "Contacter le support",
                loadComponent: () => import("./features/help/help-form").then((m) => m.HelpForm),
            },
        ],
    },
    {
        path: "",
        component: AuthLayout,
        canActivate: [guestGuard],
        children: [
            {
                path: "login",
                title: "Connexion",
                loadComponent: () => import("./features/auth/login/login").then((m) => m.Login),
            },
            {
                path: "register",
                title: "S'inscrire",
                loadComponent: () =>
                    import("./features/auth/register/register").then((m) => m.Register),
            },
            {
                path: "verify-email",
                title: "Confirmez votre adresse",
                loadComponent: () =>
                    import("./features/auth/verify-email/verify-email").then((m) => m.VerifyEmail),
            },
            {
                path: "forgot-password",
                title: "Mot de passe oublié",
                loadComponent: () =>
                    import("./features/auth/forgot-password/forgot-password").then(
                        (m) => m.ForgotPassword,
                    ),
            },
        ],
    },
    {
        // Espace partenaire : comptes à part, sans aucun accès aux données des commerces
        path: "referrer",
        canActivate: [referrerGuard, referrerRulesGuard],
        loadComponent: () =>
            import("./features/referrer/referrer-layout/referrer-layout").then(
                (m) => m.ReferrerLayout,
            ),
        children: [
            {
                path: "",
                title: "Accueil",
                loadComponent: () =>
                    import("./features/referrer/home/referrer-home").then((m) => m.ReferrerHome),
            },
            {
                path: "shops",
                title: "Mes commerces",
                loadComponent: () =>
                    import("./features/referrer/shops/referrer-shops").then((m) => m.ReferrerShops),
            },
            {
                path: "earnings",
                title: "Mes gains",
                loadComponent: () =>
                    import("./features/referrer/earnings/referrer-earnings").then(
                        (m) => m.ReferrerEarnings,
                    ),
            },
            {
                path: "payouts",
                title: "Retraits",
                loadComponent: () =>
                    import("./features/referrer/payouts/referrer-payouts").then(
                        (m) => m.ReferrerPayouts,
                    ),
            },
            {
                path: "profile",
                title: "Mon profil",
                loadComponent: () =>
                    import("./features/referrer/profile/referrer-profile").then(
                        (m) => m.ReferrerProfile,
                    ),
            },
        ],
    },
    {
        // Connexion et mots de passe du partenaire. Après l'espace : sinon /referrer tomberait ici, sur une page vide
        path: "referrer",
        component: AuthLayout,
        data: { audience: "partner" },
        children: [
            {
                path: "login",
                title: "Espace partenaire",
                canActivate: [referrerGuestGuard],
                loadComponent: () =>
                    import("./features/referrer/login/referrer-login").then((m) => m.ReferrerLogin),
            },
            {
                path: "signup",
                title: "Devenir partenaire",
                canActivate: [referrerGuestGuard],
                loadComponent: () =>
                    import("./features/referrer/signup/referrer-signup").then(
                        (m) => m.ReferrerSignup,
                    ),
            },
            {
                path: "forgot-password",
                title: "Mot de passe oublié",
                canActivate: [referrerGuestGuard],
                loadComponent: () =>
                    import("./features/referrer/forgot-password/referrer-forgot-password").then(
                        (m) => m.ReferrerForgotPassword,
                    ),
            },
            {
                // Le lien reçu par e-mail s'ouvre même si une session est ouverte sur cet appareil
                path: "set-password",
                title: "Choisir un mot de passe",
                loadComponent: () =>
                    import("./features/referrer/set-password/referrer-set-password").then(
                        (m) => m.ReferrerSetPassword,
                    ),
            },
            {
                // Lien reçu après l'inscription : il s'ouvre même si une session est ouverte
                path: "verify-email",
                title: "Vérification de l'adresse",
                loadComponent: () =>
                    import("./features/referrer/verify-email/referrer-verify-email").then(
                        (m) => m.ReferrerVerifyEmail,
                    ),
            },
            {
                path: "rules",
                title: "Règles du parrainage",
                canActivate: [referrerGuard],
                loadComponent: () =>
                    import("./features/referrer/rules/referrer-rules").then((m) => m.ReferrerRules),
            },
        ],
    },
    {
        // Retour de la page de paiement : à part, car l'accès du commerce peut être terminé
        path: "subscription/return",
        component: AuthLayout,
        canActivate: [authGuard, shopGuard, adminGuard],
        children: [
            {
                path: "",
                title: "Paiement",
                loadComponent: () =>
                    import("./features/subscription/payment-return/payment-return").then(
                        (m) => m.PaymentReturn,
                    ),
            },
        ],
    },
    {
        // Essai ou abonnement terminé : une page à part, sans le menu dont les pages sont fermées
        path: "access-ended",
        component: AuthLayout,
        canActivate: [authGuard, shopGuard],
        children: [
            {
                path: "",
                title: "Accès terminé",
                loadComponent: () =>
                    import("./features/access-ended/access-ended").then((m) => m.AccessEnded),
            },
        ],
    },
    {
        path: "",
        component: MainLayout,
        canActivate: [authGuard, shopGuard, accessGuard],
        canActivateChild: [passwordChangeGuard, moduleGuard],
        children: [
            {
                path: "dashboard",
                title: "Accueil",
                loadComponent: () =>
                    import("./features/dashboard/dashboard").then((m) => m.Dashboard),
            },
            {
                path: "products",
                title: "Produits",
                loadComponent: () => import("./features/products/products").then((m) => m.Products),
            },
            {
                path: "products/:id",
                title: "Produit",
                loadComponent: () =>
                    import("./features/products/product-page/product-page").then(
                        (m) => m.ProductPage,
                    ),
            },
            {
                path: "categories",
                title: "Catégories",
                loadComponent: () =>
                    import("./features/categories/categories").then((m) => m.Categories),
            },
            {
                path: "categories/:id",
                title: "Catégorie",
                loadComponent: () =>
                    import("./features/categories/category-page/category-page").then(
                        (m) => m.CategoryPage,
                    ),
            },
            {
                path: "admin",
                title: "Bilan",
                canActivate: [adminGuard],
                loadComponent: () =>
                    import("./features/admin-space/admin-space").then((m) => m.AdminSpace),
            },
            {
                path: "stock-entries/new",
                title: "Nouvelle entrée de stock",
                canActivate: [adminGuard],
                loadComponent: () =>
                    import("./features/stock-entries/new-stock-entry/new-stock-entry").then(
                        (m) => m.NewStockEntry,
                    ),
            },
            {
                path: "stock-entries",
                title: "Entrées de stock",
                canActivate: [adminGuard],
                loadComponent: () =>
                    import("./features/stock-entries/stock-entries").then((m) => m.StockEntries),
            },
            {
                path: "stock-movements",
                title: "Historique du stock",
                loadComponent: () =>
                    import("./features/stock-movements/stock-movements").then(
                        (m) => m.StockMovements,
                    ),
            },
            {
                path: "suppliers",
                title: "Fournisseurs",
                canActivate: [adminGuard],
                loadComponent: () =>
                    import("./features/suppliers/suppliers").then((m) => m.Suppliers),
            },
            {
                path: "suppliers/:id",
                title: "Fournisseur",
                canActivate: [adminGuard],
                loadComponent: () =>
                    import("./features/suppliers/supplier-page/supplier-page").then(
                        (m) => m.SupplierPage,
                    ),
            },
            {
                path: "purchase-orders",
                title: "Commandes fournisseur",
                loadComponent: () =>
                    import("./features/purchase-orders/purchase-orders").then(
                        (m) => m.PurchaseOrders,
                    ),
            },
            {
                path: "purchase-orders/new",
                title: "Nouvelle commande",
                canActivate: [adminGuard],
                loadComponent: () =>
                    import("./features/purchase-orders/new-purchase-order/new-purchase-order").then(
                        (m) => m.NewPurchaseOrder,
                    ),
            },
            {
                path: "purchase-orders/:id/receive",
                title: "Arrivée de marchandise",
                loadComponent: () =>
                    import("./features/purchase-orders/receive-order/receive-order").then(
                        (m) => m.ReceiveOrder,
                    ),
            },
            {
                path: "purchase-orders/:id",
                title: "Commande fournisseur",
                loadComponent: () =>
                    import("./features/purchase-orders/purchase-order-page/purchase-order-page").then(
                        (m) => m.PurchaseOrderPage,
                    ),
            },
            {
                path: "users",
                title: "Employés",
                canActivate: [adminGuard],
                loadComponent: () => import("./features/users/users").then((m) => m.Users),
            },
            {
                path: "users/:id",
                title: "Employé",
                canActivate: [adminGuard],
                loadComponent: () =>
                    import("./features/users/user-page/user-page").then((m) => m.UserPage),
            },
            {
                path: "audit-logs",
                title: "Historique des actions",
                canActivate: [adminGuard],
                loadComponent: () =>
                    import("./features/audit-logs/audit-logs").then((m) => m.AuditLogs),
            },
            {
                path: "subscription",
                title: "Abonnement",
                canActivate: [adminGuard, subscriptionGuard],
                loadComponent: () =>
                    import("./features/subscription/subscription").then((m) => m.Subscription),
            },
            {
                path: "inventories",
                title: "Inventaires",
                loadComponent: () =>
                    import("./features/inventories/inventories").then((m) => m.Inventories),
            },
            {
                path: "inventories/new",
                title: "Nouveau comptage",
                loadComponent: () =>
                    import("./features/inventories/new-inventory").then((m) => m.NewInventory),
            },
            {
                path: "inventories/:id/count",
                title: "Comptage",
                canDeactivate: [unsavedChangesGuard],
                loadComponent: () =>
                    import("./features/inventories/inventory-count").then((m) => m.InventoryCount),
            },
            {
                path: "inventories/:id",
                title: "Inventaire",
                loadComponent: () =>
                    import("./features/inventories/inventory-page").then((m) => m.InventoryPage),
            },
            {
                path: "alerts",
                title: "Alertes de stock",
                loadComponent: () => import("./features/alerts/alerts").then((m) => m.Alerts),
            },
            {
                path: "alerts/supplier/:id",
                title: "Commande fournisseur",
                canActivate: [adminGuard],
                loadComponent: () =>
                    import("./features/alerts/supplier-order/supplier-order").then(
                        (m) => m.SupplierOrder,
                    ),
            },
            {
                path: "alerts/rotation",
                title: "Vitesse de vente",
                loadComponent: () =>
                    import("./features/alerts/rotation/rotation").then((m) => m.Rotation),
            },
            {
                path: "sales",
                title: "Ventes",
                loadComponent: () => import("./features/sales/sales").then((m) => m.Sales),
            },
            {
                path: "sales/new",
                title: "Nouvelle vente",
                loadComponent: () =>
                    import("./features/sales/new-sale/new-sale").then((m) => m.NewSale),
            },
            {
                path: "sales/:id",
                title: "Vente",
                loadComponent: () =>
                    import("./features/sales/sale-page/sale-page").then((m) => m.SalePage),
            },
            {
                path: "customers",
                title: "Clients et crédits",
                loadComponent: () =>
                    import("./features/customers/customers").then((m) => m.Customers),
            },
            {
                path: "customers/:id",
                title: "Client",
                loadComponent: () =>
                    import("./features/customers/customer-page/customer-page").then(
                        (m) => m.CustomerPage,
                    ),
            },
            {
                path: "cash",
                title: "Caisse",
                loadComponent: () => import("./features/cash/cash").then((m) => m.Cash),
            },
            {
                path: "cash/sessions",
                title: "Historique des caisses",
                canActivate: [adminGuard],
                loadComponent: () =>
                    import("./features/cash/cash-sessions/cash-sessions").then(
                        (m) => m.CashSessions,
                    ),
            },
            {
                path: "expenses",
                title: "Dépenses",
                canActivate: [adminGuard],
                loadComponent: () => import("./features/expenses/expenses").then((m) => m.Expenses),
            },
            {
                path: "expenses/new",
                title: "Nouvelle dépense",
                canActivate: [adminGuard],
                loadComponent: () =>
                    import("./features/expenses/new-expense/new-expense").then((m) => m.NewExpense),
            },
            {
                path: "expenses/:id",
                title: "Dépense",
                canActivate: [adminGuard],
                loadComponent: () =>
                    import("./features/expenses/expense-page/expense-page").then(
                        (m) => m.ExpensePage,
                    ),
            },
            {
                path: "cash/sessions/:id",
                title: "Caisse",
                loadComponent: () =>
                    import("./features/cash/cash-session-page/cash-session-page").then(
                        (m) => m.CashSessionPage,
                    ),
            },
            {
                path: "messages",
                title: "Messages",
                canActivate: [adminGuard],
                loadComponent: () => import("./features/messages/messages").then((m) => m.Messages),
            },
            {
                path: "support",
                title: "Assistance",
                data: { side: "user" },
                loadComponent: () =>
                    import("./features/support/support-inbox").then((m) => m.SupportInbox),
            },
            {
                path: "support/new",
                title: "Nouveau message",
                data: { side: "user", compose: true },
                loadComponent: () =>
                    import("./features/support/support-inbox").then((m) => m.SupportInbox),
            },
            {
                path: "support/:id",
                title: "Assistance",
                data: { side: "user" },
                loadComponent: () =>
                    import("./features/support/support-inbox").then((m) => m.SupportInbox),
            },
            {
                // Le sommaire et les pages personnelles sont ouverts à l'employé, le reste à l'administrateur
                path: "settings",
                children: [
                    {
                        path: "",
                        title: "Paramètres",
                        loadComponent: () =>
                            import("./features/settings/settings").then((m) => m.Settings),
                    },
                    {
                        path: "shop",
                        title: "Mon commerce",
                        canActivate: [adminGuard],
                        canDeactivate: [unsavedChangesGuard],
                        loadComponent: () =>
                            import("./features/settings/settings-shop/settings-shop").then(
                                (m) => m.SettingsShop,
                            ),
                    },
                    // Le ticket de caisse se règle maintenant dans Mon commerce
                    { path: "receipt", redirectTo: "shop" },
                    {
                        path: "stock",
                        title: "Paramètres du stock",
                        canActivate: [adminGuard],
                        canDeactivate: [unsavedChangesGuard],
                        loadComponent: () =>
                            import("./features/settings/settings-stock/settings-stock").then(
                                (m) => m.SettingsStock,
                            ),
                    },
                    {
                        path: "alert-email",
                        title: "E-mail des alertes",
                        canActivate: [adminGuard],
                        canDeactivate: [unsavedChangesGuard],
                        loadComponent: () =>
                            import("./features/settings/settings-alert-email/settings-alert-email").then(
                                (m) => m.SettingsAlertEmail,
                            ),
                    },
                    {
                        path: "cash",
                        title: "Paramètres de la caisse",
                        canActivate: [adminGuard],
                        canDeactivate: [unsavedChangesGuard],
                        loadComponent: () =>
                            import("./features/settings/settings-cash/settings-cash").then(
                                (m) => m.SettingsCash,
                            ),
                    },
                    {
                        path: "install",
                        title: "Installer l'application",
                        loadComponent: () =>
                            import("./features/settings/settings-install/settings-install").then(
                                (m) => m.SettingsInstall,
                            ),
                    },
                    {
                        path: "sales",
                        title: "Paramètres des ventes",
                        canActivate: [adminGuard],
                        canDeactivate: [unsavedChangesGuard],
                        loadComponent: () =>
                            import("./features/settings/settings-sales/settings-sales").then(
                                (m) => m.SettingsSales,
                            ),
                    },
                    {
                        path: "export",
                        title: "Sauvegarde et export",
                        canActivate: [adminGuard],
                        loadComponent: () =>
                            import("./features/settings/settings-export/settings-export").then(
                                (m) => m.SettingsExport,
                            ),
                    },
                    {
                        path: "account",
                        title: "Mon profil",
                        canDeactivate: [unsavedChangesGuard],
                        loadComponent: () =>
                            import("./features/settings/settings-account/settings-account").then(
                                (m) => m.SettingsAccount,
                            ),
                    },
                    {
                        path: "password",
                        title: "Mot de passe",
                        canDeactivate: [unsavedChangesGuard],
                        loadComponent: () =>
                            import("./features/settings/settings-password/settings-password").then(
                                (m) => m.SettingsPassword,
                            ),
                    },
                ],
            },
            ...upcoming.map(([path, heading, adminOnly]) => ({
                path,
                title: heading,
                data: { heading },
                canActivate: adminOnly ? [adminGuard] : [],
                loadComponent: comingSoon,
            })),
        ],
    },
    {
        path: "owner",
        canActivate: [authGuard, ownerGuard],
        loadComponent: () =>
            import("./features/owner/owner-layout/owner-layout").then((m) => m.OwnerLayout),
        children: [
            {
                path: "",
                title: "Accueil",
                loadComponent: () =>
                    import("./features/owner/dashboard/owner-dashboard").then(
                        (m) => m.OwnerDashboard,
                    ),
            },
            {
                path: "shops",
                title: "Commerces",
                loadComponent: () => import("./features/owner/shops/shops").then((m) => m.Shops),
            },
            {
                path: "shops/:id/access",
                title: "Fonctions",
                loadComponent: () =>
                    import("./features/owner/shop-access/shop-access").then((m) => m.ShopAccess),
            },
            {
                path: "shops/:id/activity",
                title: "Activité du commerce",
                loadComponent: () =>
                    import("./features/owner/shop-activity/shop-activity").then(
                        (m) => m.ShopActivity,
                    ),
            },
            {
                path: "shops/:id",
                title: "Commerces",
                loadComponent: () =>
                    import("./features/owner/shop-page/shop-page").then((m) => m.ShopPage),
            },
            {
                path: "subscriptions",
                title: "Abonnements",
                loadComponent: () =>
                    import("./features/owner/subscriptions/subscriptions").then(
                        (m) => m.Subscriptions,
                    ),
            },
            {
                path: "referrers",
                title: "Partenaires",
                loadComponent: () =>
                    import("./features/owner/referral/referrers/referrers").then(
                        (m) => m.Referrers,
                    ),
            },
            {
                path: "referrers/:id",
                title: "Partenaire",
                loadComponent: () =>
                    import("./features/owner/referral/referrer-page/referrer-page").then(
                        (m) => m.ReferrerPage,
                    ),
            },
            {
                path: "stats",
                title: "Statistiques",
                loadComponent: () =>
                    import("./features/owner/stats/owner-stats").then((m) => m.OwnerStats),
            },
            {
                path: "support",
                title: "Messages",
                loadComponent: () =>
                    import("./features/owner/inbox/owner-inbox").then((m) => m.OwnerInbox),
            },
            // Anciennes adresses : l'élément ouvert est maintenant dans ?id= de la boîte
            {
                path: "support/:id",
                redirectTo: ({ params }) => `/owner/support?id=${params["id"]}`,
            },
            {
                path: "announcements",
                pathMatch: "full",
                redirectTo: "/owner/support?onglet=annonces",
            },
            {
                path: "announcements/new",
                title: "Nouvelle annonce",
                loadComponent: () =>
                    import("./features/owner/announcements/announcement-form/announcement-form").then(
                        (m) => m.AnnouncementForm,
                    ),
            },
            {
                path: "announcements/:id",
                redirectTo: ({ params }) => `/owner/support?onglet=annonces&id=${params["id"]}`,
            },
            {
                path: "announcements/:id/edit",
                title: "Modifier l'annonce",
                loadComponent: () =>
                    import("./features/owner/announcements/announcement-form/announcement-form").then(
                        (m) => m.AnnouncementForm,
                    ),
            },
            // Les demandes sans compte sont un onglet de la boîte de messages
            { path: "help", redirectTo: "/owner/support?onglet=sans-compte" },
            {
                path: "security",
                title: "Sécurité",
                loadComponent: () =>
                    import("./features/owner/security/security-layout/security-layout").then(
                        (m) => m.SecurityLayout,
                    ),
                children: [
                    {
                        path: "",
                        title: "Sécurité",
                        loadComponent: () =>
                            import("./features/owner/security/security-overview/security-overview").then(
                                (m) => m.SecurityOverview,
                            ),
                    },
                    {
                        path: "journal",
                        title: "Journal de sécurité",
                        loadComponent: () =>
                            import("./features/owner/security/security-list/security-list").then(
                                (m) => m.SecurityList,
                            ),
                    },
                    // Anciennes adresses des cinq onglets : le journal avec le bon type
                    { path: "logins", redirectTo: "/owner/security/journal?type=echecs" },
                    { path: "locked", redirectTo: "/owner/security/journal?type=bloques" },
                    { path: "history", redirectTo: "/owner/security/journal" },
                    { path: "events", redirectTo: "/owner/security/journal?type=refuses" },
                ],
            },
            {
                path: "settings",
                title: "Réglages",
                loadComponent: () =>
                    import("./features/owner/settings/settings-hub").then((m) => m.OwnerSettings),
            },
            {
                path: "settings/mail",
                title: "E-mails d'envoi",
                loadComponent: () =>
                    import("./features/owner/mail-settings/mail-settings").then(
                        (m) => m.MailSettingsPage,
                    ),
            },
            {
                path: "settings/whatsapp",
                title: "Contact WhatsApp",
                loadComponent: () =>
                    import("./features/owner/settings/whatsapp-settings").then(
                        (m) => m.WhatsappSettingsPage,
                    ),
            },
            {
                path: "settings/payments",
                title: "Paiement des abonnements",
                loadComponent: () =>
                    import("./features/owner/settings/payment-settings/payment-settings").then(
                        (m) => m.PaymentSettings,
                    ),
            },
            {
                path: "settings/account",
                title: "Compte",
                loadComponent: () =>
                    import("./features/owner/settings/owner-account/owner-account").then(
                        (m) => m.OwnerAccount,
                    ),
            },
        ],
    },
    { path: "**", redirectTo: "dashboard" },
];
