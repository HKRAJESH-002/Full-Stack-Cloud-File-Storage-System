import React, { useState } from "react";
import axios from "axios";

function App() {

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [files, setFiles] = useState([]);

  const API = "http://localhost:5000";


  // ========= TOKEN =========

  const getToken = () => {
    return localStorage.getItem("token");
  };


  // ================= LOGIN =================

  const login = async () => {

    try {

      const res = await axios.post(
        API + "/login",
        { email, password }
      );

      alert(res.data.message);

      if (res.data.token) {

        localStorage.setItem(
          "token",
          res.data.token
        );

        console.log("TOKEN:", res.data.token);

      }

    } catch (err) {

      console.log(err);

      alert(
        err.response?.data?.message ||
        "Login error"
      );

    }

  };


  // ================= LOGOUT =================

  const logout = () => {

    localStorage.removeItem("token");
    setFiles([]);

    alert("Logged out");

  };


  // ================= DASHBOARD =================

  const dashboard = async () => {

    const token = getToken();

    if (!token)
      return alert("Login first");

    try {

      const res = await axios.get(
        API + "/dashboard",
        {
          headers: {
            authorization: token,
          },
        }
      );

      alert(res.data.message);

    } catch (err) {

      console.log(err);

      alert(
        err.response?.data?.message ||
        "Not authorized"
      );

    }

  };


  // ================= UPLOAD =================

  const uploadFile = async (e) => {

    const token = getToken();

    if (!token)
      return alert("Login first");

    if (!e.target.files[0])
      return alert("Select file");

    try {

      const formData =
        new FormData();

      formData.append(
        "file",
        e.target.files[0]
      );

      const res = await axios.post(
        API + "/upload",
        formData,
        {
          headers: {
            authorization: token,
          },
        }
      );

      alert(res.data.message);

      await getFiles();

    } catch (err) {

      console.log(err);

      alert(
        err.response?.data?.message ||
        "Upload error"
      );

    }

  };


  // ================= MY FILES =================

  const getFiles = async () => {

    const token = getToken();

    if (!token)
      return alert("Login first");

    try {

      const res = await axios.get(
        API + "/myfiles",
        {
          headers: {
            authorization: token,
          },
        }
      );

      console.log("MYFILES:", res.data);

      if (Array.isArray(res.data)) {
        setFiles(res.data);
      } else {
        setFiles([]);
      }

    } catch (err) {

      console.log(err);

      alert(
        err.response?.data?.message ||
        "Error loading files"
      );

    }

  };


  // ================= ADMIN FILES =================

  const getAllFiles = async () => {

    const token = getToken();

    if (!token)
      return alert("Login first");

    try {

      const res = await axios.get(
        API + "/allfiles",
        {
          headers: {
            authorization: token,
          },
        }
      );

      console.log("ADMIN:", res.data);

      if (Array.isArray(res.data)) {

        setFiles(res.data);

      } else {

        alert(res.data.message);
        setFiles([]);

      }

    } catch (err) {

      console.log(err);

      alert(
        err.response?.data?.message ||
        "Admin error"
      );

    }

  };


  // ================= DOWNLOAD =================

  const download = (filename) => {

    if (!filename) return;

    const token = getToken();

    window.open(
      API +
        "/download/" +
        filename +
        "?token=" +
        token
    );

  };


  // ================= DELETE =================

  const deleteFile = async (filename) => {

    const token = getToken();

    if (!token)
      return alert("Login first");

    try {

      const res = await axios.delete(
        API + "/delete/" + filename,
        {
          headers: {
            authorization: token,
          },
        }
      );

      alert(res.data.message);

      await getFiles();

    } catch (err) {

      console.log(err);

      alert(
        err.response?.data?.message ||
        "Delete error"
      );

    }

  };


  // ================= UI =================

  return (

    <div style={{ padding: 20 }}>

      <h1>SecureShare</h1>


      <input
        placeholder="Email"
        onChange={(e) =>
          setEmail(e.target.value)
        }
      />

      <br /><br />

      <input
        type="password"
        placeholder="Password"
        onChange={(e) =>
          setPassword(e.target.value)
        }
      />

      <br /><br />

      <button onClick={login}>
        Login
      </button>

      <button onClick={logout}>
        Logout
      </button>

      <br /><br />

      <button onClick={dashboard}>
        Dashboard
      </button>

      <hr />


      <input
        type="file"
        onChange={uploadFile}
      />

      <br /><br />

      <button onClick={getFiles}>
        My Files
      </button>

      <button onClick={getAllFiles}>
        All Files (Admin)
      </button>

      <hr />


      {Array.isArray(files) &&
        files.map((f) => (

          <div key={f.id}>

            {f.filename}

            <button
              onClick={() =>
                download(f.filename)
              }
            >
              Download
            </button>

            <button
              onClick={() =>
                deleteFile(f.filename)
              }
            >
              Delete
            </button>

          </div>

        ))}

    </div>

  );

}

export default App;