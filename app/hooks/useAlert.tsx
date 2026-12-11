import { createContext, useContext, useState, type Context } from "react";
import type { AlertProps } from "~/common/components/alert";
import { v4 as uuidv4 } from "uuid";
import Alert from "~/common/components/alert";

interface AlertsProps extends Omit<AlertProps, "open"> {}

interface IAlert {
  alert: (props: AlertsProps) => string;
  confirm: (props: AlertsProps) => string;
  /** 확인 버튼 하나짜리 안내 (브라우저 alert 대체) */
  notice: (message: string, options?: { title?: string; onClose?: () => void }) => string;
  hideAlert: (key: string) => void;
  hideAlertAll: () => void;
}

// AlertProvider 밖이거나(HMR로 Context가 새로 만들어진 경우 포함) 연결이 끊기면
// 팝업이 조용히 안 뜨므로 개발 모드에서 경고를 남긴다
const warnNoProvider = () => {
  if (import.meta.env.DEV) {
    console.warn("[useAlert] AlertProvider와 연결되지 않아 팝업을 띄우지 못했습니다. 새로고침해 주세요.");
  }
  return "";
};

const AlertContext: Context<IAlert> = createContext<IAlert>({
  alert: warnNoProvider,
  confirm: warnNoProvider,
  notice: warnNoProvider,
  hideAlert: (key: string) => {},
  hideAlertAll: () => {},
});

export const AlertProvider = ({ children }: { children: React.ReactNode }) => {
  const initialAlert: AlertProps = {
    open: false,
    title: "",
    message: "",
    primaryButton: { label: "", onClick: () => {} },
  };
  const [alerts, setAlerts] = useState<AlertProps>(initialAlert);
  const [alertKey, setAlertKey] = useState<string>("");

  const initialState = () => {
    setAlerts(initialAlert);
  };

  const handleAlert = (props: AlertsProps) => {
    const { title, message, primaryButton, secondaryButton } = props;

    const newAlertKey = uuidv4();
    setAlertKey(newAlertKey);

    setAlerts({
      open: true,
      title: title,
      message: message,
      primaryButton: {
        label: primaryButton.label,
        onClick: () => {
          primaryButton?.onClick();
          initialState();
        },
      },
      secondaryButton: secondaryButton
        ? {
            label: secondaryButton.label,
            onClick: () => {
              secondaryButton?.onClick();
              initialState();
            },
          }
        : undefined,
    });

    return newAlertKey;
  };

  const handleNotice = (
    message: string,
    options?: { title?: string; onClose?: () => void }
  ) =>
    handleAlert({
      title: options?.title ?? "알림",
      message,
      primaryButton: { label: "확인", onClick: () => options?.onClose?.() },
    });

  return (
    <AlertContext.Provider
      value={{
        alert: handleAlert,
        confirm: handleAlert,
        notice: handleNotice,
        hideAlert: () => "",
        hideAlertAll: () => {},
      }}
    >
      {children}
      <Alert key={alertKey} {...alerts} />
    </AlertContext.Provider>
  );
};

export const useAlert = () => useContext(AlertContext);
