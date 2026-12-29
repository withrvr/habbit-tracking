/** The question before a destructive action, shown in place of the button that asked. */
export function Confirm(props: {
  text: string;
  action: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div class="danger-box" role="alert">
      <p>{props.text}</p>
      <div class="actions">
        <button type="button" class="btn" onClick={props.onCancel}>
          Cancel
        </button>
        <button type="button" class="btn btn-danger" onClick={props.onConfirm}>
          {props.action}
        </button>
      </div>
    </div>
  );
}
