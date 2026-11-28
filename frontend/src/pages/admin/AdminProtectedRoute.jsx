import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import api from "../../services/api";

function AdminProtectedRoute() {

    const [loading, setLoading] =
        useState(true);

    const [isAdmin, setIsAdmin] =
        useState(false);


    useEffect(() => {

        let cancelled = false;

        const checkAdmin = async () => {

            try {

                const response = await api.get("/user/profile");

                const user =
                    response.data?.user ||
                    response.data?.data ||
                    response.data?.result ||
                    response.data;

                if (!cancelled) {
                    setIsAdmin(user?.role === "admin");
                }

            }
            catch (err) {

                console.error(
                    "Admin Authentication Error:",
                    err
                );

                if (!cancelled) {
                    setIsAdmin(false);
                }

            }
            finally {

                if (!cancelled) {
                    setLoading(false);
                }

            }

        };

        checkAdmin();

        return () => {
            cancelled = true;
        };

    }, []);


    // =====================================================
    // CHECKING AUTHENTICATION
    // =====================================================

    if (loading) {

        return (

            <div
                style={{
                    minHeight: "100vh",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "white",
                    fontSize: "18px"
                }}
            >
                Checking admin access...
            </div>

        );

    }


    // =====================================================
    // NOT ADMIN
    // =====================================================

    if (!isAdmin) {

        return (
            <Navigate
                to="/login"
                replace
            />
        );

    }


    // =====================================================
    // ADMIN
    // =====================================================

    return <Outlet />;

}

export default AdminProtectedRoute;
