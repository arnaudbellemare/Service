import { createBrowserRouter } from "react-router-dom";
import { AppLayout } from "../layouts/AppLayout";
import { AuthPage } from "../pages/AuthPage";
import { BoutiquePage } from "../pages/BoutiquePage";
import { HomePage } from "../pages/HomePage";
import { NotFoundPage } from "../pages/NotFoundPage";
import { OrdersPage } from "../pages/OrdersPage";
import { OrderTrackingDetailPage } from "../pages/OrderTrackingDetailPage";
import { QuoteRequestPage } from "../pages/QuoteRequestPage";
import { ProjectManagerDashboardPage } from "../pages/ProjectManagerDashboardPage";
import { ServiceRequestPage } from "../pages/ServiceRequestPage";
import { TicketDetailPage } from "../pages/TicketDetailPage";
import { TicketsPage } from "../pages/TicketsPage";
import { ProtectedManagerRoute } from "./ProtectedManagerRoute";
import { TrackingCategoryPage } from "../pages/TrackingCategoryPage";
import { TrackingHubPage } from "../pages/TrackingHubPage";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "boutique", element: <BoutiquePage /> },
      { path: "appel-service", element: <ServiceRequestPage /> },
      { path: "commandes", element: <OrdersPage /> },
      { path: "soumission", element: <QuoteRequestPage /> },
      {
        path: "gestion-projet",
        element: (
          <ProtectedManagerRoute>
            <ProjectManagerDashboardPage />
          </ProtectedManagerRoute>
        )
      },
      { path: "suivi", element: <TrackingHubPage /> },
      { path: "suivi/commandes/:orderId", element: <OrderTrackingDetailPage /> },
      { path: "suivi/:categoryId", element: <TrackingCategoryPage /> },
      { path: "tickets", element: <TicketsPage /> },
      { path: "tickets/:ticketId", element: <TicketDetailPage /> },
      { path: "auth", element: <AuthPage /> },
      { path: "*", element: <NotFoundPage /> }
    ]
  }
]);
