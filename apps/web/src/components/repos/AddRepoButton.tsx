import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useApiToken } from "../../hooks/useApiToken";
import { Icon } from "../shared/Icon";
import { Modal } from "../shared/Modal";
import { RepoForm } from "./RepoForm";

export function AddRepoButton() {
  const [open, setOpen] = useState(false);
  const { hasToken } = useApiToken();
  const navigate = useNavigate();

  if (!hasToken) {
    return (
      <Link to="/settings" className="btn btn-ghost btn-sm hidden sm:inline-flex" title="Add your API token in Settings to add repos">
        <Icon name="plus" /> Add repo
      </Link>
    );
  }
  return (
    <>
      <button type="button" className="btn btn-primary btn-sm" onClick={() => setOpen(true)}>
        <Icon name="plus" /> <span className="hidden sm:inline">Add repo</span>
      </button>
      <Modal open={open} title="Add a repo" onClose={() => setOpen(false)}>
        <RepoForm
          onCancel={() => setOpen(false)}
          onDone={(repo) => {
            setOpen(false);
            navigate(`/repos/${repo.fullName}`);
          }}
        />
      </Modal>
    </>
  );
}
