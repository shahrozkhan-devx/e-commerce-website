function Button({ className = "", children, ...props }) {
  return (
    <button className={`ui-button ${className}`.trim()} {...props}>
      {children}
    </button>
  );
}

Button.Icon = function ButtonIcon({ children }) {
  return <span className="ui-button-icon" aria-hidden="true">{children}</span>;
};

Button.Label = function ButtonLabel({ children }) {
  return <span className="ui-button-label">{children}</span>;
};

export default Button;
