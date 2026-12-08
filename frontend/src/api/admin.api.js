import axiosInstance from "./axiosInstance";

export const getPermissionList = () => axiosInstance.get("/admin/permissions");

export const getUsers = () => axiosInstance.get("/admin/users");

// changes: any of { fullName, email, role, isActive, permissions: { key: bool } }
export const updateUser = (id, changes) => axiosInstance.patch(`/admin/users/${id}`, changes);

export const deleteUser = (id) => axiosInstance.delete(`/admin/users/${id}`);
